using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.IO;
using System.Linq;
using System.Text.Json;
using Jellyfin.Plugin.LikeLoveHate.Models;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.LikeLoveHate.Data;

/// <summary>
/// JSON-file backed repository for user reactions.
/// If the file exists but cannot be read, it is left untouched and every operation throws
/// an <see cref="IOException"/> until the server is restarted with a readable file.
/// A failed save also throws an <see cref="IOException"/> and changes nothing.
/// </summary>
public class ReactionRepository
{
    private static readonly JsonSerializerOptions _jsonOptions = new() { WriteIndented = true };

    private readonly string _dataPath;
    private readonly ILogger _logger;
    private readonly object _lock = new();

    // Null when the file could not be read, so that nothing can overwrite it
    private Dictionary<string, UserReaction>? _reactions;

    /// <summary>
    /// Initializes a new instance of the <see cref="ReactionRepository"/> class.
    /// </summary>
    /// <param name="appPaths">Application paths for locating plugin config directory.</param>
    /// <param name="logger">Logger instance.</param>
    public ReactionRepository(IApplicationPaths appPaths, ILogger logger)
    {
        _dataPath = Path.Combine(appPaths.PluginConfigurationsPath, "Jellyfin.Plugin.LikeLoveHate", "reactions.json");
        _logger = logger;
        _reactions = LoadReactions();
    }

    /// <summary>
    /// Raised after changed reactions are saved. Handlers run under the lock, so they must return at once.
    /// </summary>
    public event EventHandler? Changed;

    private static string GetKey(Guid itemId, Guid userId) => $"{itemId}_{userId}";

    /// <summary>
    /// Save or update a user's reaction.
    /// </summary>
    /// <param name="reaction">The reaction to save.</param>
    public void SaveReaction(UserReaction reaction)
    {
        lock (_lock)
        {
            var updated = new Dictionary<string, UserReaction>(Reactions());
            updated[GetKey(reaction.ItemId, reaction.UserId)] = reaction;
            PersistReactions(updated);
        }
    }

    /// <summary>
    /// Get a specific user's reaction for an item.
    /// </summary>
    /// <param name="itemId">The media item ID.</param>
    /// <param name="userId">The user ID.</param>
    /// <returns>The reaction, or null if none exists.</returns>
    public UserReaction? GetReaction(Guid itemId, Guid userId)
    {
        lock (_lock)
        {
            var key = GetKey(itemId, userId);
            return Reactions().TryGetValue(key, out var reaction) ? reaction : null;
        }
    }

    /// <summary>
    /// Get all reactions for a media item.
    /// </summary>
    /// <param name="itemId">The media item ID.</param>
    /// <returns>Read-only collection of reactions ordered by most recent first.</returns>
    public IReadOnlyList<UserReaction> GetReactionsForItem(Guid itemId)
    {
        lock (_lock)
        {
            return Reactions().Values
                .Where(r => r.ItemId == itemId)
                .OrderByDescending(r => r.Timestamp)
                .ToList()
                .AsReadOnly();
        }
    }

    /// <summary>
    /// Delete a user's reaction for an item.
    /// </summary>
    /// <param name="itemId">The media item ID.</param>
    /// <param name="userId">The user ID.</param>
    public void DeleteReaction(Guid itemId, Guid userId)
    {
        lock (_lock)
        {
            var updated = new Dictionary<string, UserReaction>(Reactions());
            if (updated.Remove(GetKey(itemId, userId)))
            {
                PersistReactions(updated);
            }
        }
    }

    /// <summary>
    /// Get aggregate reaction statistics for an item.
    /// </summary>
    /// <param name="itemId">The media item ID.</param>
    /// <returns>The reaction stats.</returns>
    public ReactionStats GetStatsForItem(Guid itemId)
    {
        lock (_lock)
        {
            var items = Reactions().Values.Where(r => r.ItemId == itemId).ToList();
            var stats = new ReactionStats
            {
                Likes = items.Count(r => r.Reaction == ReactionType.Like),
                Loves = items.Count(r => r.Reaction == ReactionType.Love),
                Hates = items.Count(r => r.Reaction == ReactionType.Hate),
                Total = items.Count,
            };

            foreach (var item in items)
            {
                stats.UserReactions[item.UserId] = item;
            }

            return stats;
        }
    }

    /// <summary>
    /// Get all reactions across all items (for export).
    /// </summary>
    /// <returns>Read-only collection of all reactions.</returns>
    public IReadOnlyList<UserReaction> GetAllReactions()
    {
        lock (_lock)
        {
            return Reactions().Values.ToList().AsReadOnly();
        }
    }

    /// <summary>
    /// Import a list of reactions, merging with existing data.
    /// </summary>
    /// <param name="importedReactions">The reactions to import.</param>
    /// <returns>The number of reactions imported/updated.</returns>
    public int ImportReactions(IEnumerable<UserReaction> importedReactions)
    {
        lock (_lock)
        {
            var updated = new Dictionary<string, UserReaction>(Reactions());
            int count = 0;
            foreach (var reaction in importedReactions)
            {
                // Validate basic fields
                if (reaction.UserId == Guid.Empty || reaction.ItemId == Guid.Empty || reaction.Reaction == ReactionType.None)
                {
                    continue;
                }

                updated[GetKey(reaction.ItemId, reaction.UserId)] = reaction;
                count++;
            }

            if (count > 0)
            {
                PersistReactions(updated);
            }

            return count;
        }
    }

    /// <summary>
    /// Wipe all reactions from the database.
    /// </summary>
    public void WipeAllReactions()
    {
        lock (_lock)
        {
            // Refuses to wipe a file that could not be read
            _ = Reactions();
            PersistReactions(new Dictionary<string, UserReaction>());
        }
    }

    private Dictionary<string, UserReaction> Reactions()
        => _reactions ?? throw new IOException("The reactions file could not be read. See the server log for details.");

    private Dictionary<string, UserReaction>? LoadReactions()
    {
        try
        {
            var json = File.ReadAllText(_dataPath);
            return JsonSerializer.Deserialize<Dictionary<string, UserReaction>>(json)
                ?? throw new JsonException("The file contains null instead of reactions.");
        }
        catch (Exception ex) when (ex is FileNotFoundException or DirectoryNotFoundException)
        {
            // Nothing has been saved yet
            return new Dictionary<string, UserReaction>();
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "LikeLoveHate: Could not read {Path}. The file has been left untouched and reactions are unavailable. Repair or move the file, then restart Jellyfin",
                _dataPath);
            return null;
        }
    }

    // Must be called while holding _lock. The new set becomes current only once it is on disk
    private void PersistReactions(Dictionary<string, UserReaction> reactions)
    {
        // Write a complete copy next to the file, then rename it over the original,
        // so a crash cannot leave a half-written reactions file behind
        var tempPath = _dataPath + ".tmp";
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_dataPath)!);

            using (var stream = new FileStream(tempPath, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(stream, reactions, _jsonOptions);
                stream.Flush(flushToDisk: true);
            }

            File.Move(tempPath, _dataPath, overwrite: true);
        }
        catch (Exception ex)
        {
            try
            {
                File.Delete(tempPath);
            }
            catch (Exception cleanupEx)
            {
                _logger.LogWarning(cleanupEx, "LikeLoveHate: Could not remove temporary file {Path}", tempPath);
            }

            // The message reaches API clients, so it leaves out server paths; the inner exception has them for the log
            throw new IOException("Reactions could not be saved. See the server log for details.", ex);
        }

        _reactions = reactions;
        Changed?.Invoke(this, EventArgs.Empty);
    }
}
