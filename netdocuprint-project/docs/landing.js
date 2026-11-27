/* PURPOSE IS TO MANAGE THE LANDING PAGE MOBILE MENU, LOOPING BACKGROUND CLIPS, AND MISSING VIDEO PLACEHOLDERS */
(function () {
  'use strict';

  /* PURPOSE IS TO MONITOR VIDEO CLIP PLAYBACK STATES AND DISPLAY A PLACEHOLDER WHEN A FILE IS MISSING OR UNPLAYABLE */
  document.querySelectorAll('.lp-clip').forEach(function (clip) {
    var video = clip.querySelector('video');
    if (!video) return;
    var sources = video.querySelectorAll('source');
    var last = sources[sources.length - 1];

    function setState(state) { clip.setAttribute('data-state', state); }
    function check() {
      if (video.readyState >= 2) setState('ready');
      else if (video.networkState === 3 || video.error) setState('missing'); /* PURPOSE IS TO FLAG MISSING OR UNUSABLE SOURCES WHEN NETWORK STATE IS 3 */
    }

    if (last) last.addEventListener('error', function () { setState('missing'); }); /* PURPOSE IS TO HANDLE FAILURE OF THE FINAL FALLBACK SOURCE */
    video.addEventListener('error', function () { setState('missing'); });
    video.addEventListener('loadeddata', function () { setState('ready'); });
    /* PURPOSE IS TO RESUME PLAYBACK IF THE BROWSER PAUSES A CLIP WHILE THE PAGE IS VISIBLE */
    function keepPlaying() {
      if (clip.getAttribute('data-state') !== 'missing' && !document.hidden) {
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      }
    }
    video.addEventListener('pause', function () { if (!video.ended) keepPlaying(); });
    document.addEventListener('visibilitychange', keepPlaying);
    video.addEventListener('loadeddata', keepPlaying);

    window.addEventListener('load', check);
    setTimeout(check, 1500); /* PURPOSE IS TO RECHECK CLIP STATE IN CASE EVENTS FIRED BEFORE THIS SCRIPT RAN */
  });

  /* PURPOSE IS TO CONTROL OPENING, CLOSING, AND RESPONSIVE RESETTING OF THE MOBILE NAVIGATION MENU */
  var header = document.querySelector('.lp-header');
  var button = document.getElementById('lp-menu-btn');
  if (!header || !button) return;

  function setOpen(open) {
    header.classList.toggle('open', open);
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  button.addEventListener('click', function () { setOpen(!header.classList.contains('open')); });
  document.querySelectorAll('#lp-nav a').forEach(function (link) {
    link.addEventListener('click', function () { setOpen(false); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  window.addEventListener('resize', function () { if (window.innerWidth >= 900) setOpen(false); });
})();