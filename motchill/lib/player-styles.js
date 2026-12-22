// CSS for the player shell and the controls used when the custom player cannot attach.
export const PLAYER_CSS = `
.mc-shell{position:relative!important;isolation:isolate;background:#000;min-height:180px;aspect-ratio:16/9;width:100%;overflow:hidden;box-sizing:border-box!important}
.mc-shell:fullscreen{width:100vw!important;height:100vh!important;min-height:0!important;max-width:none!important;max-height:none!important;padding:0!important;margin:0!important;border:0!important;aspect-ratio:auto!important;box-sizing:border-box!important}
.mc-shell:fullscreen::before,.mc-shell:fullscreen::after{display:none!important;content:none!important;padding:0!important}
.mc-shell:not(.mc-shell-page)>.mc-media-host,.mc-player-stage>iframe[data-mc-managed]{width:100%!important;height:100%!important;position:absolute!important;inset:0!important;border:0!important}
.mc-shell video{max-width:100%;max-height:100%}
.mc-shell,.jwplayer,#player-wrap,.plyr,.video-js,.art-video-player{touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.jwplayer .jw-display-icon-rewind,.jwplayer .jw-display-icon-next{display:none!important}
.mc-player-stage{position:absolute;inset:0;pointer-events:none}
.mc-player-stage>iframe:not(.mc-prepared),.mc-player-stage>button,.mc-player-stage>.mc-gesture-surface{pointer-events:auto}
.mc-player-stage>.mc-prepared{position:fixed!important;left:-10000px!important;top:0!important;width:640px!important;height:360px!important;opacity:0!important;pointer-events:none!important}
.mc-shell.mc-shell-page{isolation:auto;background:transparent;min-height:0;aspect-ratio:auto;overflow:visible}
.mc-shell-page>.mc-player-stage{inset:auto}
.mc-shell-page:fullscreen{background:#000}
.mc-shell-page:fullscreen>.mc-player-stage,.mc-shell-page:fullscreen>.mc-media-host{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important}
.mc-shell-page:fullscreen>:not(.mc-player-stage):not(.mc-media-host):not(script):not(style){display:none!important}
.mc-player-ui{position:absolute!important;z-index:2147483000!important;color:#fff!important;font:500 14px sans-serif!important}
button.mc-player-ui{border:.5px solid rgba(255,255,255,.28)!important;border-radius:999px!important;background:rgba(255,255,255,.12)!important;backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);padding:6px 14px!important;cursor:pointer!important;touch-action:manipulation}
.mc-next-action{right:16px;bottom:64px;display:flex;align-items:center;gap:6px;white-space:nowrap;animation:mc-pop-in .25s ease-out}
button.mc-player-lock{left:48px;top:50%;width:48px;height:48px;padding:0!important;display:flex;align-items:center;justify-content:center;border-radius:50%!important;transform:translateY(-50%);opacity:0;pointer-events:none;transition:opacity .2s}
.mc-player-lock svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
button.mc-player-lock{background:rgba(0,0,0,.3)!important;border:.5px solid rgba(255,255,255,.35)!important;backdrop-filter:none;-webkit-backdrop-filter:none}
.mc-player-lock.mc-lock-visible{opacity:1;pointer-events:auto}
.mc-locked .jw-controls,.mc-locked .jw-controlbar,.mc-locked .jw-settings-menu,.mc-locked .jw-icon-display{display:none!important}
.mc-locked .mc-gesture-surface{inset:0!important}
.mc-player-status{left:12px;right:12px;top:58px;padding:8px;background:#151515dd;border-radius:6px;pointer-events:none}
.mc-player-retry{left:12px;top:112px}.mc-player-back{left:110px;top:112px}
.mc-player-tip{transform:translate(-50%,-50%);display:flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;overflow:hidden;background:rgba(255,255,255,.12);backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);border:.5px solid rgba(255,255,255,.28);white-space:nowrap;pointer-events:none;transition:opacity .2s}
.mc-player-tip.mc-skip.mc-tip-on{animation:mc-pop .25s ease-out}
.mc-player-tip.mc-forward.mc-tip-on svg{animation:mc-nudge-right .35s ease-out}
.mc-player-tip.mc-back.mc-tip-on svg{animation:mc-nudge-left .35s ease-out}
.mc-chevrons{display:flex}.mc-chevrons svg{margin-left:-1px;opacity:.3;animation:mc-run 1s ease-in-out infinite}
.mc-chevrons svg:nth-child(2){animation-delay:.15s}.mc-chevrons svg:nth-child(3){animation-delay:.3s}
@keyframes mc-pop-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes mc-pop{from{transform:translate(-50%,-50%) scale(.85)}60%{transform:translate(-50%,-50%) scale(1.04)}to{transform:translate(-50%,-50%) scale(1)}}
@keyframes mc-nudge-right{from{transform:translateX(-4px);opacity:.3}to{transform:none;opacity:1}}@keyframes mc-nudge-left{from{transform:translateX(4px);opacity:.3}to{transform:none;opacity:1}}
@keyframes mc-run{0%,100%{opacity:.3;transform:translateX(0)}35%{opacity:1;transform:translateX(2px)}}
.mc-gesture-surface{position:absolute;inset:48px 0 62px;z-index:2147482999;touch-action:manipulation;background:transparent}
.mc-player-ui[hidden],.mc-gesture-surface[hidden]{display:none!important}
.mc-player-stage[data-mc-custom="1"]>.mc-next-action,.mc-player-stage[data-mc-custom="1"]>.mc-player-lock,.mc-player-stage[data-mc-custom="1"]>.mc-gesture-surface{display:none!important}
html.mc-managed-page,html.mc-managed-page body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#000!important}
.mc-managed-path{display:block!important;position:static!important;padding:0!important;margin:0!important;width:100%!important;height:100%!important;min-height:0!important;max-width:none!important}
.mc-managed-path>:not(.mc-managed-path):not(.mc-managed-target):not(script):not(style){display:none!important}
.mc-managed-target{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;margin:0!important;z-index:100!important}
`;
