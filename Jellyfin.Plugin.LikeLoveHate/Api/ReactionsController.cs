using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Mime;
using System.Reflection;
using System.Text.Json;
using System.Threading.Tasks;
using Jellyfin.Plugin.LikeLoveHate;
using Jellyfin.Plugin.LikeLoveHate.Data;
using Jellyfin.Plugin.LikeLoveHate.Models;
using MediaBrowser.Common.Api;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Controller.Net;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.LikeLoveHate.Api;

/// <summary>
/// API controller for user reactions (Like / Love / Hate).
/// Every endpoint needs a signed-in user unless marked otherwise.
/// </summary>
[ApiController]
[Authorize]
[Route("LikeLoveHate")]
public class ReactionsController : ControllerBase
{
    private static readonly JsonSerializerOptions _jsonOptions = new() { WriteIndented = true };

    private readonly ReactionRepository _repository;
    private readonly ILogger<ReactionsController> _logger;
    private readonly IAuthorizationContext _authorizationContext;

    /// <summary>
    /// Initializes a new instance of the <see cref="ReactionsController"/> class.
    /// </summary>
    /// <param name="logger">Logger instance.</param>
    /// <param name="authorizationContext">Resolves the signed-in user of a request.</param>
    public ReactionsController(ILogger<ReactionsController> logger, IAuthorizationContext authorizationContext)
    {
        _logger = logger;
        _authorizationContext = authorizationContext;
        _repository = Plugin.Instance!.Tracker;
    }

    /// <summary>
    /// Set the signed-in user's reaction on a media item.
    /// </summary>
    /// <param name="itemId">The item ID.</param>
    /// <param name="reaction">The reaction type (1=Like, 2=Love, 3=Hate).</param>
    /// <returns>Success or error result.</returns>
    [HttpPost("React")]
    [Produces(MediaTypeNames.Application.Json)]
    public async Task<ActionResult> ReactToItem(
        [FromQuery] Guid itemId,
        [FromQuery] int reaction)
    {
        try
        {
            if (reaction < 1 || reaction > 3)
            {
                return BadRequest(new { success = false, message = "Reaction must be 1 (Like), 2 (Love), or 3 (Hate)" });
            }

            var auth = await _authorizationContext.GetAuthorizationInfo(HttpContext).ConfigureAwait(false);
            if (auth.User is null)
            {
                // API keys are not tied to a user, so they cannot react
                return Forbid();
            }

            var userReaction = new UserReaction
            {
                ItemId = itemId,
                UserId = auth.UserId,
                Reaction = (ReactionType)reaction,
                Timestamp = DateTime.UtcNow,
                UserName = auth.User.Username,
            };

            _repository.SaveReaction(userReaction);

            var reactionName = userReaction.Reaction switch
            {
                ReactionType.Like => "liked",
                ReactionType.Love => "loved",
                ReactionType.Hate => "disliked",
                _ => "reacted to",
            };

            _logger.LogInformation("User {UserName} ({UserId}) {Reaction} item {ItemId}", userReaction.UserName, userReaction.UserId, reactionName, itemId);

            return Ok(new { success = true, message = "Reaction saved successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error saving reaction");
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }

    /// <summary>
    /// Get all reactions and stats for a media item.
    /// </summary>
    /// <param name="itemId">The item ID.</param>
    /// <returns>Reactions list and aggregate stats.</returns>
    [HttpGet("Item/{itemId}")]
    [Produces(MediaTypeNames.Application.Json)]
    public ActionResult GetItemReactions(Guid itemId)
    {
        try
        {
            var reactions = _repository.GetReactionsForItem(itemId);
            var stats = _repository.GetStatsForItem(itemId);

            return Ok(new
            {
                success = true,
                reactions = reactions.Select(r => new
                {
                    userId = r.UserId,
                    userName = r.UserName,
                    reaction = (int)r.Reaction,
                    reactionName = r.Reaction.ToString(),
                    timestamp = r.Timestamp,
                }),
                likes = stats.Likes,
                loves = stats.Loves,
                hates = stats.Hates,
                total = stats.Total,
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching reactions for item {ItemId}", itemId);
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }

    /// <summary>
    /// Get the current user's reaction for an item.
    /// </summary>
    /// <param name="itemId">The item ID.</param>
    /// <returns>The user's reaction or null.</returns>
    [HttpGet("MyReaction/{itemId}")]
    [Produces(MediaTypeNames.Application.Json)]
    public async Task<ActionResult> GetMyReaction(Guid itemId)
    {
        try
        {
            var userId = (await _authorizationContext.GetAuthorizationInfo(HttpContext).ConfigureAwait(false)).UserId;
            var reaction = _repository.GetReaction(itemId, userId);

            if (reaction == null)
            {
                return Ok(new { success = true, reaction = (int?)null });
            }

            return Ok(new
            {
                success = true,
                reaction = (int)reaction.Reaction,
                reactionName = reaction.Reaction.ToString(),
                timestamp = reaction.Timestamp,
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching own reaction on item {ItemId}", itemId);
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }

    /// <summary>
    /// Delete the signed-in user's reaction for an item.
    /// </summary>
    /// <param name="itemId">The item ID.</param>
    /// <returns>Success or error result.</returns>
    [HttpDelete("Reaction")]
    [Produces(MediaTypeNames.Application.Json)]
    public async Task<ActionResult> DeleteReaction([FromQuery] Guid itemId)
    {
        try
        {
            var userId = (await _authorizationContext.GetAuthorizationInfo(HttpContext).ConfigureAwait(false)).UserId;
            _repository.DeleteReaction(itemId, userId);
            _logger.LogInformation("User {UserId} removed reaction on item {ItemId}", userId, itemId);
            return Ok(new { success = true, message = "Reaction deleted successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting reaction");
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }

    /// <summary>
    /// Get the configured reaction colors and the web client's options.
    /// </summary>
    /// <returns>JSON with likeColor, loveColor, hateColor and reactOnCollections.</returns>
    [HttpGet("Colors")]
    [AllowAnonymous]
    [Produces(MediaTypeNames.Application.Json)]
    public ActionResult GetColors()
    {
        var config = Plugin.Instance?.Configuration;
        return Ok(new
        {
            likeColor = config?.LikeColor ?? "#4fc3f7",
            loveColor = config?.LoveColor ?? "#e040fb",
            hateColor = config?.HateColor ?? "#ef5350",
            reactOnCollections = config?.ReactOnCollections ?? false,
        });
    }

    /// <summary>
    /// Export all reactions as JSON.
    /// </summary>
    /// <returns>JSON file download.</returns>
    [HttpGet("Export")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [Produces(MediaTypeNames.Application.Json)]
    public ActionResult ExportReactions()
    {
        try
        {
            var reactions = _repository.GetAllReactions();
            var json = JsonSerializer.Serialize(reactions, _jsonOptions);
            return File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", "reactions_export.json");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error exporting reactions");
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }

    /// <summary>
    /// Import reactions from a JSON file.
    /// </summary>
    /// <param name="file">The JSON file to import.</param>
    /// <returns>Import result.</returns>
    [HttpPost("Import")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [Produces(MediaTypeNames.Application.Json)]
    public async Task<ActionResult> ImportReactions(IFormFile file)
    {
        try
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new { success = false, message = "No file uploaded" });
            }

            using var stream = file.OpenReadStream();
            var reactions = await JsonSerializer.DeserializeAsync<List<UserReaction>>(stream).ConfigureAwait(false);

            if (reactions == null)
            {
                return BadRequest(new { success = false, message = "Invalid JSON format" });
            }

            var count = _repository.ImportReactions(reactions);
            _logger.LogInformation("Imported {Count} reactions from file", count);

            return Ok(new { success = true, count, message = $"Successfully imported {count} reactions" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error importing reactions");
            return StatusCode(500, new { success = false, message = "Error importing file: " + ex.Message });
        }
    }

    /// <summary>
    /// Wipe all reactions data.
    /// </summary>
    /// <returns>Success message.</returns>
    [HttpDelete("Wipe")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [Produces(MediaTypeNames.Application.Json)]
    public ActionResult WipeReactions()
    {
        try
        {
            _repository.WipeAllReactions();
            _logger.LogInformation("All reactions wiped by admin");
            return Ok(new { success = true, message = "All reactions have been wiped successfully" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error wiping reactions");
            return StatusCode(500, new { success = false, message = ex.Message });
        }
    }

    /// <summary>
    /// Serves the client-side reactions script from embedded resources.
    /// </summary>
    /// <returns>JavaScript content.</returns>
    [HttpGet("ClientScript")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [Produces("application/javascript")]
    public ActionResult GetClientScript()
    {
        try
        {
            var assembly = Assembly.GetExecutingAssembly();
            var resourceName = "Jellyfin.Plugin.LikeLoveHate.ClientScript.reactions.js";

            using Stream? stream = assembly.GetManifestResourceStream(resourceName);
            if (stream == null)
            {
                _logger.LogWarning("LikeLoveHate: Embedded resource {Resource} not found", resourceName);
                return NotFound("Client script not found");
            }

            using StreamReader reader = new StreamReader(stream);
            var script = reader.ReadToEnd();

            return Content(script, "application/javascript");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "LikeLoveHate: Error serving client script");
            return StatusCode(500, "Error serving client script");
        }
    }
}
