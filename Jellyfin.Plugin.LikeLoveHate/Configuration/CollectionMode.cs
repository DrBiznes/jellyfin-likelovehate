namespace Jellyfin.Plugin.LikeLoveHate.Configuration;

/// <summary>
/// Which collections the plugin builds from reactions.
/// </summary>
public enum CollectionMode
{
    /// <summary>
    /// No collections.
    /// </summary>
    Off = 0,

    /// <summary>
    /// One collection of titles with more Love and Like than Hate.
    /// </summary>
    Loved = 1,

    /// <summary>
    /// The loved collection, and a second one of titles with more Hate than Love and Like.
    /// </summary>
    LovedAndHated = 2,

    /// <summary>
    /// One collection of every title with a reaction.
    /// </summary>
    Combined = 3,
}
