/**
 * Unified Ad Monetization Layer (AdManager)
 * - Auto-detects Mobile Data / Wi-Fi (`navigator.onLine`)
 * - Banner Ad (always on when online)
 * - Rewarded Video Ads (Hammer, Shake, Revive — highest eCPM)
 * - Interstitial Ads (every 2nd Game Over)
 * - 5-Minute Automatic High-eCPM Rewarded Interstitial Break (policy-safe 3s countdown)
 */
window.AdManager = (function () {
  const CONFIG = {
    PROVIDER: 'demo', // Change to 'admob' | 'crazygames' | 'poki' before publishing

    // Google AdMob Official TEST IDs (Replace with your real AdMob Unit IDs!)
    ADMOB_IDS: {
      banner:               'ca-app-pub-3940256099942544/6300978111',
      interstitial:         'ca-app-pub-3940256099942544/1033173712',
      rewarded:             'ca-app-pub-3940256099942544/5224354917',
      rewardedInterstitial: 'ca-app-pub-3940256099942544/5354046379'
    },

    INTERSTITIAL_EVERY_N_GAMES: 2,
    AUTO_AD_INTERVAL_MS: 5 * 60 * 1000 // Every 5 minutes when online
  };

  let gamesPlayed = 0;
  let initialized = false;
  let bannerVisible = false;
  let adShowing = false;
  let autoTimerId = null;

  const modal = document.getElementById('ad-modal');
  const typeLabel = document.getElementById('ad-type-label');
  const timerEl = document.getElementById('ad-countdown');
  const titleEl = document.getElementById('ad-title');
  const closeBtn = document.getElementById('btn-ad-close');
  const bannerText = document.getElementById('banner-text');

  function isOnline() {
    return typeof navigator === 'undefined' ? true : navigator.onLine;
  }

  function updateBannerStatus() {
    if (!bannerText) return;
    if (isOnline()) {
      bannerText.textContent =
        CONFIG.PROVIDER === 'demo'
          ? '🟢 Online — Banner + 5-Min Auto High-eCPM Ads Active'
          : '🟢 Ads Connected';
    } else {
      bannerText.textContent = '🔴 Offline — Data ya Wi-Fi ON hote hi Ads auto-start honge';
    }
  }

  function runDemoAd(kind, title) {
    return new Promise((resolve) => {
      adShowing = true;
      let secs = kind === 'interstitial' ? 2 : 3;
      const labels = {
        rewarded: '🎬 REWARDED VIDEO AD (HIGH eCPM)',
        rewardedInterstitial: '💰 5-MIN AUTO VIDEO AD (HIGH eCPM)',
        interstitial: '📺 INTERSTITIAL AD (DEMO)'
      };
      typeLabel.textContent = labels[kind] || labels.rewarded;
      titleEl.textContent = title || 'High-eCPM Sponsor Video Playing...';
      timerEl.textContent = secs + 's';
      closeBtn.disabled = true;
      closeBtn.textContent = `Wait ${secs}s...`;
      modal.classList.remove('hidden');

      const iv = setInterval(() => {
        secs--;
        if (secs > 0) {
          timerEl.textContent = secs + 's';
          closeBtn.textContent = `Wait ${secs}s...`;
        } else {
          clearInterval(iv);
          timerEl.textContent = 'Done';
          closeBtn.disabled = false;
          closeBtn.textContent = kind === 'interstitial' ? 'Close Ad' : 'Claim & Continue';
        }
      }, 1000);

      closeBtn.onclick = () => {
        clearInterval(iv);
        modal.classList.add('hidden');
        adShowing = false;
        resolve(true);
      };
    });
  }

  async function tryConnectAds() {
    updateBannerStatus();
    if (!isOnline()) return;

    try {
      if (CONFIG.PROVIDER === 'admob' && window.Capacitor?.Plugins?.AdMob) {
        const { AdMob } = window.Capacitor.Plugins;
        if (!initialized) {
          await AdMob.initialize({ testingDevices: [], initializeForTesting: false });
          initialized = true;
        }
        if (!bannerVisible) {
          await AdMob.showBanner({
            adId: CONFIG.ADMOB_IDS.banner,
            adSize: 'ADAPTIVE_BANNER',
            position: 'BOTTOM_CENTER',
            margin: 0
          });
          bannerVisible = true;
          document.getElementById('banner-ad')?.classList.add('hidden');
        }
        AdMob.prepareRewardVideoAd({ adId: CONFIG.ADMOB_IDS.rewarded }).catch(() => {});
        AdMob.prepareRewardInterstitialAd?.({ adId: CONFIG.ADMOB_IDS.rewardedInterstitial }).catch(() => {});
        AdMob.prepareInterstitial({ adId: CONFIG.ADMOB_IDS.interstitial }).catch(() => {});
      } else if (CONFIG.PROVIDER === 'crazygames' && window.CrazyGames?.SDK && !initialized) {
        await window.CrazyGames.SDK.init();
        initialized = true;
      } else if (CONFIG.PROVIDER === 'poki' && window.PokiSDK && !initialized) {
        await window.PokiSDK.init();
        initialized = true;
      }
    } catch (e) {
      setTimeout(tryConnectAds, 8000);
    }
  }

  async function init() {
    window.addEventListener('online', () => tryConnectAds());
    window.addEventListener('offline', () => {
      bannerVisible = false;
      updateBannerStatus();
    });
    await tryConnectAds();
  }

  async function showRewarded(rewardTitle) {
    if (!isOnline()) {
      alert('Internet (Mobile Data ya Wi-Fi) ON karo Rewarded Ad dekhne ke liye!');
      return false;
    }
    if (adShowing) return false;

    if (CONFIG.PROVIDER === 'crazygames' && window.CrazyGames?.SDK) {
      adShowing = true;
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
          adFinished: () => { adShowing = false; resolve(true); },
          adError: () => { adShowing = false; resolve(false); }
        });
      });
    }
    if (CONFIG.PROVIDER === 'poki' && window.PokiSDK) {
      adShowing = true;
      const ok = Boolean(await window.PokiSDK.rewardedBreak());
      adShowing = false;
      return ok;
    }
    if (CONFIG.PROVIDER === 'admob' && window.Capacitor?.Plugins?.AdMob) {
      adShowing = true;
      const { AdMob } = window.Capacitor.Plugins;
      try {
        await AdMob.prepareRewardVideoAd({ adId: CONFIG.ADMOB_IDS.rewarded });
        const res = await AdMob.showRewardVideoAd();
        AdMob.prepareRewardVideoAd({ adId: CONFIG.ADMOB_IDS.rewarded }).catch(() => {});
        adShowing = false;
        return Boolean(res);
      } catch (e) {
        adShowing = false;
        return false;
      }
    }
    return runDemoAd('rewarded', rewardTitle);
  }

  // High-eCPM 5-minute automatic Rewarded Interstitial video ad
  async function showTimedHighEcpmAd() {
    if (!isOnline() || adShowing) return false;

    if (CONFIG.PROVIDER === 'crazygames' && window.CrazyGames?.SDK) {
      adShowing = true;
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('midgame', {
          adFinished: () => { adShowing = false; resolve(true); },
          adError: () => { adShowing = false; resolve(false); }
        });
      });
    }
    if (CONFIG.PROVIDER === 'poki' && window.PokiSDK) {
      adShowing = true;
      await window.PokiSDK.commercialBreak();
      adShowing = false;
      return true;
    }
    if (CONFIG.PROVIDER === 'admob' && window.Capacitor?.Plugins?.AdMob) {
      adShowing = true;
      const { AdMob } = window.Capacitor.Plugins;
      try {
        if (AdMob.prepareRewardInterstitialAd && AdMob.showRewardInterstitialAd) {
          await AdMob.prepareRewardInterstitialAd({ adId: CONFIG.ADMOB_IDS.rewardedInterstitial });
          await AdMob.showRewardInterstitialAd();
          AdMob.prepareRewardInterstitialAd({ adId: CONFIG.ADMOB_IDS.rewardedInterstitial }).catch(() => {});
        } else {
          await AdMob.prepareInterstitial({ adId: CONFIG.ADMOB_IDS.interstitial });
          await AdMob.showInterstitial();
          AdMob.prepareInterstitial({ adId: CONFIG.ADMOB_IDS.interstitial }).catch(() => {});
        }
        adShowing = false;
        return true;
      } catch (e) {
        adShowing = false;
        return false;
      }
    }
    return runDemoAd('rewardedInterstitial', '5-Min Break — High-eCPM Video Ad (+50 Bonus!)');
  }

  function startAutoBreakTimer(onTrigger) {
    if (autoTimerId) clearInterval(autoTimerId);
    autoTimerId = setInterval(() => {
      if (isOnline() && !adShowing && document.visibilityState === 'visible') {
        onTrigger();
      }
    }, CONFIG.AUTO_AD_INTERVAL_MS);
  }

  async function maybeShowInterstitial() {
    gamesPlayed++;
    if (!isOnline() || adShowing) return false;
    if (gamesPlayed % CONFIG.INTERSTITIAL_EVERY_N_GAMES !== 0) return false;

    if (CONFIG.PROVIDER === 'crazygames' && window.CrazyGames?.SDK) {
      adShowing = true;
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('midgame', {
          adFinished: () => { adShowing = false; resolve(true); },
          adError: () => { adShowing = false; resolve(false); }
        });
      });
    }
    if (CONFIG.PROVIDER === 'poki' && window.PokiSDK) {
      adShowing = true;
      await window.PokiSDK.commercialBreak();
      adShowing = false;
      return true;
    }
    if (CONFIG.PROVIDER === 'admob' && window.Capacitor?.Plugins?.AdMob) {
      adShowing = true;
      const { AdMob } = window.Capacitor.Plugins;
      try {
        await AdMob.prepareInterstitial({ adId: CONFIG.ADMOB_IDS.interstitial });
        await AdMob.showInterstitial();
        AdMob.prepareInterstitial({ adId: CONFIG.ADMOB_IDS.interstitial }).catch(() => {});
        adShowing = false;
        return true;
      } catch (e) {
        adShowing = false;
        return false;
      }
    }
    return runDemoAd('interstitial', 'Short Interstitial Break');
  }

  return {
    init,
    showRewarded,
    showTimedHighEcpmAd,
    startAutoBreakTimer,
    maybeShowInterstitial,
    isOnline,
    CONFIG
  };
})();
