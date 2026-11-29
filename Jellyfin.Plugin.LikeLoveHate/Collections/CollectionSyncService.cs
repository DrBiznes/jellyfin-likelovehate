using System;
using System.Threading;
using System.Threading.Tasks;
using MediaBrowser.Model.Plugins;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.LikeLoveHate.Collections;

/// <summary>
/// Updates the collections shortly after reactions or settings change.
/// </summary>
public sealed class CollectionSyncService : BackgroundService
{
    // Lets a burst of clicks become one update
    private static readonly TimeSpan _delay = TimeSpan.FromSeconds(3);

    private readonly ReactionCollections _collections;
    private readonly ILogger<CollectionSyncService> _logger;
    private readonly SemaphoreSlim _changed = new(0);

    /// <summary>
    /// Initializes a new instance of the <see cref="CollectionSyncService"/> class.
    /// </summary>
    /// <param name="collections">Updates the collections.</param>
    /// <param name="logger">Logger instance.</param>
    public CollectionSyncService(ReactionCollections collections, ILogger<CollectionSyncService> logger)
    {
        _collections = collections;
        _logger = logger;
    }

    /// <inheritdoc />
    public override void Dispose()
    {
        _changed.Dispose();
        base.Dispose();
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var plugin = Plugin.Instance!;
        plugin.Tracker.Changed += OnReactionsChanged;
        plugin.ConfigurationChanged += OnConfigurationChanged;
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                await _changed.WaitAsync(stoppingToken).ConfigureAwait(false);
                await Task.Delay(_delay, stoppingToken).ConfigureAwait(false);

                // This update covers everything signalled so far
                while (await _changed.WaitAsync(0, stoppingToken).ConfigureAwait(false))
                {
                }

                try
                {
                    await _collections.SyncAsync(stoppingToken).ConfigureAwait(false);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    _logger.LogError(ex, "LikeLoveHate: Could not update the collections");
                }
            }
        }
        finally
        {
            plugin.Tracker.Changed -= OnReactionsChanged;
            plugin.ConfigurationChanged -= OnConfigurationChanged;
        }
    }

    private void OnReactionsChanged(object? sender, EventArgs e) => _changed.Release();

    private void OnConfigurationChanged(object? sender, BasePluginConfiguration e) => _changed.Release();
}
