using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Jellyfin.Data.Enums;
using Jellyfin.Plugin.LikeLoveHate.Configuration;
using Jellyfin.Plugin.LikeLoveHate.Models;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Collections;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.Audio;
using MediaBrowser.Controller.Entities.Movies;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.LikeLoveHate.Collections;

/// <summary>
/// Makes the server's collections match the reactions and the settings.
/// The plugin's collections are recognized by their folder name, which never changes, so they
/// can be renamed freely and no collection made by anyone else is ever touched.
/// </summary>
public sealed class ReactionCollections : IDisposable
{
    private static readonly Shelf[] _shelves =
    [
        new(
            "LikeLoveHate loved",
            "Loved on",
            config => config.LovedCollectionName,
            mode => mode is CollectionMode.Loved or CollectionMode.LovedAndHated,
            (positives, hates) => positives > hates),
        new(
            "LikeLoveHate hated",
            "Hated on",
            config => config.HatedCollectionName,
            mode => mode is CollectionMode.LovedAndHated,
            (positives, hates) => hates > positives),
        new(
            "LikeLoveHate rated",
            "Rated on",
            config => config.RatedCollectionName,
            mode => mode is CollectionMode.Combined,
            (positives, hates) => positives + hates > 0),
    ];

    private readonly ICollectionManager _collectionManager;
    private readonly ILibraryManager _libraryManager;
    private readonly IServerApplicationHost _applicationHost;
    private readonly IApplicationPaths _applicationPaths;
    private readonly ILogger<ReactionCollections> _logger;
    private readonly SemaphoreSlim _gate = new(1, 1);

    /// <summary>
    /// Initializes a new instance of the <see cref="ReactionCollections"/> class.
    /// </summary>
    /// <param name="collectionManager">Creates and fills collections.</param>
    /// <param name="libraryManager">Looks up and deletes items.</param>
    /// <param name="applicationHost">Provides the server name.</param>
    /// <param name="applicationPaths">Locates the collections folder.</param>
    /// <param name="logger">Logger instance.</param>
    public ReactionCollections(
        ICollectionManager collectionManager,
        ILibraryManager libraryManager,
        IServerApplicationHost applicationHost,
        IApplicationPaths applicationPaths,
        ILogger<ReactionCollections> logger)
    {
        _collectionManager = collectionManager;
        _libraryManager = libraryManager;
        _applicationHost = applicationHost;
        _applicationPaths = applicationPaths;
        _logger = logger;
    }

    /// <summary>
    /// Create, rename, fill, empty and delete the plugin's collections as needed.
    /// </summary>
    /// <param name="cancellationToken">Cancels the update.</param>
    /// <returns>A task that completes when the collections are up to date.</returns>
    public async Task SyncAsync(CancellationToken cancellationToken)
    {
        await _gate.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            var plugin = Plugin.Instance!;
            var config = plugin.Configuration;
            var mode = config.CollectionMode;

            // Read first: if the reactions cannot be read, this throws and no collection is changed
            var titles = mode == CollectionMode.Off ? [] : Tally(plugin.Tracker.GetAllReactions());

            var collections = _libraryManager
                .GetItemList(new InternalItemsQuery { IncludeItemTypes = [BaseItemKind.BoxSet], Recursive = true })
                .OfType<BoxSet>()
                .ToList();

            foreach (var shelf in _shelves)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var collection = collections.FirstOrDefault(c => IsShelf(c, shelf));

                if (!shelf.IsUsed(mode))
                {
                    if (collection is not null)
                    {
                        Delete(collection);
                    }

                    continue;
                }

                var wanted = titles
                    .Where(t => shelf.Includes(t.Positives, t.Hates))
                    .Select(t => t.ItemId)
                    .ToList();
                var custom = shelf.CustomName(config)?.Trim();
                var name = string.IsNullOrEmpty(custom)
                    ? $"{shelf.DefaultNamePrefix} {_applicationHost.FriendlyName}"
                    : custom;

                if (collection is null)
                {
                    // Nothing to show yet, so no empty collection
                    if (wanted.Count == 0)
                    {
                        continue;
                    }

                    collection = await Create(shelf, wanted).ConfigureAwait(false);
                    _logger.LogInformation("LikeLoveHate: Created the collection {Name}", name);
                }
                else
                {
                    await SetItems(collection, wanted).ConfigureAwait(false);
                }

                // Adding titles changes the server's copy, not the one listed above. Saving a stale
                // copy would undo those changes, so read it again
                collection = _libraryManager.GetItemById(collection.Id) as BoxSet
                    ?? throw new InvalidOperationException($"The collection {name} disappeared while it was being updated.");

                // Jellyfin rates a collection after its titles, which would hide all of it from a
                // user with a rating limit. Unrated, each user still sees only the titles allowed.
                if (!string.Equals(collection.Name, name, StringComparison.Ordinal)
                    || !string.IsNullOrEmpty(collection.OfficialRating))
                {
                    collection.Name = name;
                    collection.OfficialRating = null;
                    await collection.UpdateToRepositoryAsync(ItemUpdateType.MetadataEdit, cancellationToken).ConfigureAwait(false);
                }
            }
        }
        finally
        {
            _gate.Release();
        }
    }

    /// <inheritdoc />
    public void Dispose() => _gate.Dispose();

    // Collections, people, libraries and playlists can be reacted to, but do not belong in a collection
    private static bool CanBeListed(BaseItem item)
        => item is not IItemByName && (item is not Folder || item is Series or MusicAlbum);

    // Jellyfin throws on an empty id, which the API and old data can hold
    private BaseItem? Find(Guid itemId)
        => itemId == Guid.Empty ? null : _libraryManager.GetItemById(itemId);

    private bool IsShelf(BoxSet collection, Shelf shelf)
        => string.Equals(
            collection.Path,
            Path.Combine(_applicationPaths.DataPath, "collections", shelf.FolderName + " [boxset]"),
            StringComparison.Ordinal);

    // Counts each user once per title. A show is listed once: reactions to
    // its seasons and episodes count toward the series
    private List<Title> Tally(IEnumerable<UserReaction> reactions)
    {
        return reactions
            .Select(r =>
            {
                var item = Find(r.ItemId);
                item = item switch
                {
                    Episode episode => Find(episode.SeriesId),
                    Season season => Find(season.SeriesId),
                    _ => item,
                };

                return (Item: item, Reaction: r);
            })
            .Where(x => x.Item is not null && CanBeListed(x.Item))
            .GroupBy(x => x.Item!.Id, x => x.Reaction)
            .Select(title =>
            {
                var latest = title
                    .GroupBy(r => r.UserId)
                    .Select(user => user.MaxBy(r => r.Timestamp)!.Reaction)
                    .ToList();

                return new Title(
                    title.Key,
                    latest.Count(r => r is ReactionType.Like or ReactionType.Love),
                    latest.Count(r => r == ReactionType.Hate));
            })
            .ToList();
    }

    private Task<BoxSet> Create(Shelf shelf, IReadOnlyList<Guid> itemIds)
    {
        // Jellyfin names the folder after the collection, and two collections with one name would
        // share it. So create it under the plugin's own name, then give it the chosen name.
        return _collectionManager.CreateCollectionAsync(new CollectionCreationOptions
        {
            Name = shelf.FolderName,
            IsLocked = true,
            ItemIdList = itemIds.Select(id => id.ToString("N", CultureInfo.InvariantCulture)).ToArray(),
        });
    }

    private async Task SetItems(BoxSet collection, IReadOnlyList<Guid> wanted)
    {
        var live = _libraryManager.GetItemById(collection.Id) as BoxSet ?? collection;
        var current = live.GetLinkedChildren().Select(i => i.Id).ToHashSet();
        var added = wanted.Where(id => !current.Contains(id)).ToList();
        var removed = current.Except(wanted).ToList();

        if (added.Count > 0)
        {
            await _collectionManager.AddToCollectionAsync(collection.Id, added).ConfigureAwait(false);
        }

        if (removed.Count > 0)
        {
            await _collectionManager.RemoveFromCollectionAsync(collection.Id, removed).ConfigureAwait(false);
        }
    }

    private void Delete(BoxSet collection)
    {
        _logger.LogInformation("LikeLoveHate: Removing the collection {Name}, which the settings no longer use", collection.Name);

        // Removes the collection and its own folder. The titles in it are only links and stay
        _libraryManager.DeleteItem(collection, new DeleteOptions { DeleteFileLocation = true }, true);
    }

    private sealed record Shelf(
        string FolderName,
        string DefaultNamePrefix,
        Func<PluginConfiguration, string?> CustomName,
        Func<CollectionMode, bool> IsUsed,
        Func<int, int, bool> Includes);

    private sealed record Title(Guid ItemId, int Positives, int Hates);
}
