using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.LikeLoveHate.Configuration;

/// <summary>
/// Plugin configuration for LikeLoveHate.
/// </summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>
    /// Gets or sets a value indicating whether the plugin should inject the
    /// client-side script tag into jellyfin-web's index.html.
    /// </summary>
    public bool InjectClientScript { get; set; } = true;

    /// <summary>
    /// Gets or sets a value indicating whether to log reactions to the server log.
    /// </summary>
    public bool EnableActivityLog { get; set; } = true;

    /// <summary>
    /// Gets or sets a value indicating whether collections and playlists show
    /// reaction buttons on their item page.
    /// </summary>
    public bool ReactOnCollections { get; set; }

    /// <summary>
    /// Gets or sets the color for the Like reaction button (hex format).
    /// </summary>
    public string LikeColor { get; set; } = "#4fc3f7";

    /// <summary>
    /// Gets or sets the color for the Love reaction button (hex format).
    /// </summary>
    public string LoveColor { get; set; } = "#e040fb";

    /// <summary>
    /// Gets or sets the color for the Hate reaction button (hex format).
    /// </summary>
    public string HateColor { get; set; } = "#ef5350";

    /// <summary>
    /// Gets or sets which collections are built from reactions.
    /// </summary>
    public CollectionMode CollectionMode { get; set; } = CollectionMode.Loved;

    /// <summary>
    /// Gets or sets the loved collection's name. Empty means "Loved on" plus the server name.
    /// </summary>
    public string LovedCollectionName { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the hated collection's name. Empty means "Hated on" plus the server name.
    /// </summary>
    public string HatedCollectionName { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the combined collection's name. Empty means "Rated on" plus the server name.
    /// </summary>
    public string RatedCollectionName { get; set; } = string.Empty;
}
