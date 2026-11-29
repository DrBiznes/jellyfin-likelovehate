using Jellyfin.Plugin.LikeLoveHate.Collections;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.LikeLoveHate;

/// <summary>
/// Adds the plugin's services to the server.
/// </summary>
public class PluginServiceRegistrator : IPluginServiceRegistrator
{
    /// <inheritdoc />
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddSingleton<ReactionCollections>();
        serviceCollection.AddHostedService<CollectionSyncService>();
    }
}
