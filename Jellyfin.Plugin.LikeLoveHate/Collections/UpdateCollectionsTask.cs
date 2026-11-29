using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using MediaBrowser.Model.Tasks;

namespace Jellyfin.Plugin.LikeLoveHate.Collections;

/// <summary>
/// Updates the collections at startup and once a day, catching anything a change did not,
/// such as titles returning to the library or a new server name.
/// </summary>
public class UpdateCollectionsTask : IScheduledTask
{
    private readonly ReactionCollections _collections;

    /// <summary>
    /// Initializes a new instance of the <see cref="UpdateCollectionsTask"/> class.
    /// </summary>
    /// <param name="collections">Updates the collections.</param>
    public UpdateCollectionsTask(ReactionCollections collections)
    {
        _collections = collections;
    }

    /// <inheritdoc />
    public string Name => "Update reaction collections";

    /// <inheritdoc />
    public string Key => "LikeLoveHateUpdateCollections";

    /// <inheritdoc />
    public string Description => "Makes the LikeLoveHate collections match the reactions and settings.";

    /// <inheritdoc />
    public string Category => "LikeLoveHate";

    /// <inheritdoc />
    public Task ExecuteAsync(IProgress<double> progress, CancellationToken cancellationToken)
        => _collections.SyncAsync(cancellationToken);

    /// <inheritdoc />
    public IEnumerable<TaskTriggerInfo> GetDefaultTriggers()
    {
        return
        [
            new TaskTriggerInfo { Type = TaskTriggerInfoType.StartupTrigger },
            new TaskTriggerInfo { Type = TaskTriggerInfoType.IntervalTrigger, IntervalTicks = TimeSpan.FromHours(24).Ticks },
        ];
    }
}
