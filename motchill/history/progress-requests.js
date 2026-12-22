// Answers the player script's question "where did I stop in this translation?".
export function answerProgressRequests(sites, store, recorder) {
  // Cross-userscript bridge uses JSON strings, which are safe across Firefox's
  // userscript/page compartments. Return only one current episode's progress,
  // never expose the shared history database to the page.
  document.addEventListener('mc-history-resume-request', (event) => {
    let request;
    try {
      request = JSON.parse(event.detail);
    } catch (_) {
      return;
    }
    if (!request || typeof request.id !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(request.id)) return;
    // Claim before any asynchronous storage work, including a failed/slow DB.
    // Gestures can then distinguish an absent history script from a read error.
    event.preventDefault();
    const replyError = () =>
      document.dispatchEvent(
        new CustomEvent('mc-history-resume-response', {
          detail: JSON.stringify({ id: request.id, error: true }),
        }),
      );
    store.ready
      .then(async () => {
        if (store.failed) {
          replyError();
          return;
        }
        recorder.poll();
        // The server-change event saves the outgoing progress asynchronously.
        // Wait for that journal write before reading a target-language position.
        await store.settled();
        const active = recorder.info || sites.read();
        const requestPageUrl = location.href;
        const target = request.info;
        if (!active || !target || !sites.sameFilm(active, target) || target.episodeKey !== active.episodeKey) return;
        const frame = recorder.media?.frame;
        let doc = document;
        let pageUrl = location.href;
        try {
          if (frame?.dataset.mcManaged === 'episode' && frame.dataset.mcRole === 'current' && frame.contentDocument) {
            doc = frame.contentDocument;
            pageUrl = frame.src;
          }
        } catch (_) {
          /* Native page data remains the only allowed fallback. */
        }
        const detail = sites.readDetail(doc, pageUrl);
        if (
          !detail ||
          !sites.sameFilm(active, detail) ||
          !detail.episodes.some((ep) => ep.episodeKey === target.episodeKey && ep.language === target.language)
        )
          return;
        try {
          await store.reload();
        } catch (_) {
          replyError();
          return;
        }
        const latest = recorder.info || sites.read();
        if (location.href !== requestPageUrl || !latest || !sites.sameEpisode(latest, active)) return;
        const saved = store.find(active)?.episodes?.[store.episodeSlot(target)];
        const value =
          saved && Number.isFinite(saved.position) && Number.isFinite(saved.duration)
            ? { position: saved.position, duration: saved.duration }
            : null;
        document.dispatchEvent(
          new CustomEvent('mc-history-resume-response', {
            detail: JSON.stringify({ id: request.id, value }),
          }),
        );
      })
      .catch(replyError);
  });
}
