(function () {
  let activeAudio;
  let parallax;
  let portraitEntry;

  function animatePortrait(banner) {
    portraitEntry?.cancel();
    const art = banner?.querySelector('.studio-art');
    const image = art?.querySelector('img');
    if (!image || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    function reveal() {
      if (!art.isConnected || !image.naturalWidth || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      portraitEntry = art.animate([
        { opacity: 0, transform: 'translateY(36px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 780, easing: 'cubic-bezier(.18,.7,.24,1)' });
      portraitEntry.id = 'studio-portrait-entry';
    }

    if (image.complete) reveal();
    else image.addEventListener('load', reveal, { once: true });
  }

  function initParallax(banner) {
    parallax?.abort();
    if (!banner) return;

    parallax = new AbortController();
    const { signal } = parallax;
    let frame = 0;

    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (signal.aborted) return;
        const offset = Math.min(136, Math.max(0, window.scrollY) * .34);
        banner.style.setProperty('--studio-parallax', offset + 'px');
      });
    }

    window.addEventListener('scroll', update, { passive: true, signal });
    update();
  }

  function initTimeline(timeline) {
    const seek = timeline.querySelector('.studio-seek');
    let currentAudio;
    let frame = 0;

    function refresh() {
      if (!currentAudio?.isConnected) return;
      const { duration, currentTime } = currentAudio;
      const ready = Number.isFinite(duration) && duration > 0;
      seek.disabled = !ready;
      if (!ready) {
        seek.value = 0;
        timeline.style.removeProperty('--studio-seek-percent');
        seek.removeAttribute('aria-valuetext');
        return;
      }
      seek.max = duration;
      seek.value = currentTime;
      timeline.style.setProperty('--studio-seek-percent', (currentTime / duration * 100) + '%');
      seek.setAttribute('aria-valuetext', Math.floor(currentTime) + ' 秒，共 ' + Math.ceil(duration) + ' 秒');
    }

    function tick() {
      frame = 0;
      refresh();
      if (currentAudio?.isConnected && !currentAudio.paused && !currentAudio.ended) {
        frame = requestAnimationFrame(tick);
      }
    }

    seek.addEventListener('input', function () {
      if (seek.disabled || !currentAudio) return;
      currentAudio.currentTime = Number(seek.value);
      refresh();
    });

    return {
      show(audio) {
        currentAudio = audio;
        seek.setAttribute('aria-label', audio.getAttribute('aria-label') + '播放进度');
        timeline.classList.add('is-visible');
        refresh();
        if (!frame) frame = requestAnimationFrame(tick);
      },
      refresh(audio) {
        if (currentAudio === audio) refresh();
      },
      hide(audio) {
        if (currentAudio !== audio) return;
        refresh();
        currentAudio = undefined;
        seek.disabled = true;
        timeline.classList.remove('is-visible');
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
  }

  function initPreview(preview, status, timeline) {
    const button = preview.querySelector('[data-studio-play]');
    const audio = preview.querySelector('audio');
    const label = button.querySelector('[data-studio-play-label]');
    const playLabel = label.textContent;

    function syncPlayback() {
      const playing = !audio.paused && !audio.ended;
      button.classList.toggle('is-playing', playing);
      label.textContent = playing ? button.dataset.pauseLabel : playLabel;
    }

    button.addEventListener('click', async function () {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      status.textContent = '';
      try {
        if (audio.error) audio.load();
        await audio.play();
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = '暂时无法播放，请重试。';
      }
    });
    audio.addEventListener('play', function () {
      if (!audio.isConnected) {
        audio.pause();
        return;
      }
      if (activeAudio && activeAudio !== audio) activeAudio.pause();
      activeAudio = audio;
      syncPlayback();
      timeline.show(audio);
    });
    ['pause', 'ended'].forEach(event => audio.addEventListener(event, syncPlayback));
    ['durationchange', 'timeupdate', 'seeked', 'pause'].forEach(event => {
      audio.addEventListener(event, () => timeline.refresh(audio));
    });
    ['ended', 'error'].forEach(event => audio.addEventListener(event, () => timeline.hide(audio)));

    audio.controls = false;
    audio.hidden = true;
    button.hidden = false;
  }

  function initStudio() {
    const banner = document.querySelector('[data-studio-banner]');
    initParallax(banner);
    animatePortrait(banner);
    if (activeAudio && !activeAudio.isConnected) {
      activeAudio.pause();
      activeAudio = undefined;
    }
    if (!banner || !banner.querySelector('[data-studio-play][hidden]')) return;

    const status = banner.querySelector('[role="status"]');
    const timeline = initTimeline(banner.querySelector('[data-studio-timeline]'));
    banner.querySelectorAll('[data-studio-preview]').forEach(preview => initPreview(preview, status, timeline));
  }

  document.addEventListener('DOMContentLoaded', initStudio);
  document.addEventListener('jopolis:navigate', initStudio);
  window.addEventListener('pageshow', event => {
    if (event.persisted) animatePortrait(document.querySelector('[data-studio-banner]'));
  });
})();
