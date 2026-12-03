// Bridge between Unity (C#: Assets/Scripts/YouTube.cs) and the YouTube Playables SDK (window.ytgame).
// Outside YouTube (a plain browser), saves fall back to localStorage and pause follows tab visibility.
mergeInto(LibraryManager.library, {
  YT_Init: function (goNamePtr) {
    var go = UTF8ToString(goNamePtr);
    var y = window.ytgame, on = !!(y && y.IN_PLAYABLES_ENV);
    window.__ytOn = on;
    var send = function (method, arg) {
      try {
        if (typeof SendMessage !== 'undefined') SendMessage(go, method, arg === undefined ? '' : arg);
        else if (window.unityInstance) window.unityInstance.SendMessage(go, method, arg === undefined ? '' : arg);
      } catch (e) { }
    };
    window.__ytSend = send;
    var audioCtx = function () { try { return (typeof WEBAudio !== 'undefined' && WEBAudio.audioContext) ? WEBAudio.audioContext : null; } catch (e) { return null; } };
    var pause = function () {
      send('OnYTPause');
      try { var a = audioCtx(); if (a) a.suspend(); } catch (e) { }
      try { if (typeof Module !== 'undefined' && Module.pauseMainLoop) Module.pauseMainLoop(); } catch (e) { }
    };
    var resume = function () {
      try { if (typeof Module !== 'undefined' && Module.resumeMainLoop) Module.resumeMainLoop(); } catch (e) { }
      try { var a = audioCtx(); if (a) a.resume(); } catch (e) { }
      send('OnYTResume');
    };
    if (on) {
      try { y.system.onPause(pause); } catch (e) { }
      try { y.system.onResume(resume); } catch (e) { }
      try { y.system.onAudioEnabledChange(function (en) { send('OnYTAudio', en ? '1' : '0'); }); } catch (e) { }
      try { if (y.system.isAudioEnabled() === false) setTimeout(function () { send('OnYTAudio', '0'); }, 0); } catch (e) { }
    } else {
      document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else resume(); });
    }
    window.addEventListener('error', function () { if (on) { try { y.health.logError(); } catch (e) { } } });
    return on ? 1 : 0;
  },

  YT_FirstFrameReady: function () {
    if (window.__ytOn) { try { window.ytgame.game.firstFrameReady(); } catch (e) { } }
  },

  YT_GameReady: function () {
    if (window.__ytOn) { try { window.ytgame.game.gameReady(); } catch (e) { } }
  },

  /* asynchronous: the result comes back through OnYTLoaded(string) */
  YT_LoadData: function (keyPtr) {
    var key = UTF8ToString(keyPtr), send = window.__ytSend || function () { };
    if (window.__ytOn) {
      try {
        window.ytgame.game.loadData().then(function (s) { send('OnYTLoaded', s || ''); }, function () { send('OnYTLoaded', ''); });
      } catch (e) { send('OnYTLoaded', ''); }
    } else {
      var s = ''; try { s = localStorage.getItem(key) || ''; } catch (e) { }
      setTimeout(function () { send('OnYTLoaded', s); }, 0);
    }
  },

  YT_SaveData: function (keyPtr, dataPtr) {
    var key = UTF8ToString(keyPtr), data = UTF8ToString(dataPtr);
    try {
      if (window.__ytOn) window.ytgame.game.saveData(data);
      else localStorage.setItem(key, data);
    } catch (e) { }
  },

  YT_SendScore: function (value) {
    if (window.__ytOn) { try { window.ytgame.engagement.sendScore({ value: Math.round(value) }); } catch (e) { } }
  },

  YT_LogError: function () {
    if (window.__ytOn) { try { window.ytgame.health.logError(); } catch (e) { } }
  },

  /* asynchronous: OnYTAdDone('1') when an ad was shown / reward earned, '0' otherwise */
  YT_Interstitial: function () {
    var send = window.__ytSend || function () { };
    if (!window.__ytOn) { setTimeout(function () { send('OnYTAdDone', '0'); }, 0); return; }
    try { window.ytgame.ads.requestInterstitialAd().then(function () { send('OnYTAdDone', '1'); }, function () { send('OnYTAdDone', '0'); }); }
    catch (e) { send('OnYTAdDone', '0'); }
  },

  YT_Rewarded: function (idPtr) {
    var id = UTF8ToString(idPtr), send = window.__ytSend || function () { };
    if (!window.__ytOn) { setTimeout(function () { send('OnYTAdDone', '0'); }, 0); return; }
    try { window.ytgame.ads.requestRewardedAd(id).then(function (ok) { send('OnYTAdDone', ok ? '1' : '0'); }, function () { send('OnYTAdDone', '0'); }); }
    catch (e) { send('OnYTAdDone', '0'); }
  }
});
