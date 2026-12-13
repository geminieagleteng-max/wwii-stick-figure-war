window.WWIIStick = window.WWIIStick || {};

window.WWIIStick.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDYxXTVt3QzhAGXVxnKNQ-Liv1jAuvwT58',
  authDomain: 'stick-figure-5e6eb.firebaseapp.com',
  projectId: 'stick-figure-5e6eb',
  storageBucket: 'stick-figure-5e6eb.firebasestorage.app',
  messagingSenderId: '1071469814824',
  appId: '1:1071469814824:web:05c16f8856e2cff6f2811d',
  measurementId: 'G-6F18VCQCK2',
};

class CloudManager {
  constructor(engine, callbacks = {}) {
    this.engine = engine;
    this.onAuthChange = callbacks.onAuthChange || (() => {});
    this.onSyncConflict = callbacks.onSyncConflict || (() => {});
    this.onToast = callbacks.onToast || (() => {});

    this.ready = false;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.status = 'offline';
    this.saveDebounce = null;
    this.suppressNextUpload = false;

    this.init();
  }

  init() {
    try {
      if (typeof window.firebase === 'undefined') {
        this.status = 'offline';
        return;
      }
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(window.WWIIStick.FIREBASE_CONFIG);
      }
      this.auth = window.firebase.auth();
      this.db = window.firebase.firestore();
      this.ready = true;
      this.status = 'signed_out';

      this.auth.onAuthStateChanged(async (user) => {
        this.user = user || null;
        if (user) {
          this.status = 'syncing';
          this.onAuthChange(this.user, this.status);
          await this.syncOnSignIn(user);
        } else {
          this.status = 'signed_out';
          this.onAuthChange(null, this.status);
        }
      });
    } catch (err) {
      console.warn('Firebase init skipped:', err);
      this.status = 'offline';
    }
  }

  async signInWithGoogle() {
    if (!this.ready || !this.auth) {
      this.onToast('⚠️ 雲端服務載入中或目前離線，無法連接 Google 登入');
      return;
    }
    try {
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await this.auth.signInWithPopup(provider);
    } catch (err) {
      if (err && err.code === 'auth/popup-closed-by-user') return;
      if (err && err.code === 'auth/unauthorized-domain') {
        this.onToast('⚠️ 請先在 Firebase Authentication → Authorized domains 加入目前網域');
      } else {
        this.onToast(`⚠️ Google 登入失敗：${(err && err.message) || '請稍後再試'}`);
      }
    }
  }

  async signOut() {
    if (!this.ready || !this.auth) return;
    try {
      await this.auth.signOut();
      this.onToast('已登出 Google 帳號（本地存檔仍會保留）');
    } catch (_) {}
  }

  summarizeSave(s) {
    if (!s) return { stage: 1, stars: 0, medals: 0, points: 0, bestWave: 0, vetXp: 0 };
    const stageStars = s.stageStars || {};
    const stars = Object.values(stageStars).reduce((a, b) => a + (b || 0), 0);
    const vetXp = Object.values(s.veterans || {}).reduce((acc, v) => acc + ((v.rank || 1) - 1) * 150 + (v.xp || 0), 0);
    return {
      stage: s.unlockedStage || 1,
      stars,
      medals: s.medals || 0,
      points: s.upgradePoints || 0,
      bestWave: s.bestEndlessWave || 0,
      vetXp,
    };
  }

  isFreshSave(s) {
    const sum = this.summarizeSave(s);
    const upTotal = Object.values((s && s.upgrades) || {}).reduce((a, b) => a + (b || 0), 0);
    return sum.stage <= 1 && sum.stars === 0 && sum.medals === 0 && sum.points === 0 && sum.bestWave === 0 && sum.vetXp === 0 && upTotal === 0;
  }

  stableStringify(val) {
    if (val === null || typeof val !== 'object') return JSON.stringify(val);
    if (Array.isArray(val)) return '[' + val.map((v) => this.stableStringify(v)).join(',') + ']';
    const keys = Object.keys(val).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + this.stableStringify(val[k])).join(',') + '}';
  }

  areSavesEquivalent(a, b) {
    // 1. Canonical key-order-independent check (ignoring volatile daily shop offers)
    const stripVolatile = (obj) => {
      const c = { ...obj };
      delete c.flagShop;
      return c;
    };
    if (this.stableStringify(stripVolatile(a)) === this.stableStringify(stripVolatile(b))) {
      return true;
    }
    // 2. Same core progress summary & unlocked counts (prevents false popups after game updates add new default keys)
    const sa = this.summarizeSave(a);
    const sb = this.summarizeSave(b);
    const ua = (a.unlockedUnits || []).length;
    const ub = (b.unlockedUnits || []).length;
    const upA = Object.values(a.upgrades || {}).reduce((x, y) => x + (y || 0), 0);
    const upB = Object.values(b.upgrades || {}).reduce((x, y) => x + (y || 0), 0);
    return (
      sa.stage === sb.stage &&
      sa.stars === sb.stars &&
      sa.medals === sb.medals &&
      sa.points === sb.points &&
      sa.bestWave === sb.bestWave &&
      sa.vetXp === sb.vetXp &&
      ua === ub &&
      upA === upB
    );
  }

  async syncOnSignIn(user) {
    if (!this.db || !user) return;
    try {
      const docRef = this.db.collection('users').doc(user.uid);
      const snap = await docRef.get();
      const localSave = this.engine.normalizeSaveObject(this.engine.saveData);

      if (!snap.exists || !snap.data() || !snap.data().saveData) {
        await this.uploadSaveNow(localSave);
        this.onToast(`☁️ 歡迎 ${user.displayName || '指揮官'}！本地存檔已自動備份至雲端`);
        return;
      }

      const cloudSave = snap.data().saveData;
      const cloudNormalized = this.engine.normalizeSaveObject(cloudSave);

      // Silently mark synced whenever local & cloud represent the same progress!
      if (this.areSavesEquivalent(localSave, cloudNormalized)) {
        this.status = 'synced';
        this.onAuthChange(this.user, this.status);
        return;
      }

      if (this.isFreshSave(localSave)) {
        this.suppressNextUpload = true;
        this.engine.applySaveData(cloudNormalized);
        this.suppressNextUpload = false;
        this.status = 'synced';
        this.onAuthChange(this.user, this.status);
        this.onToast(`☁️ 已從 Google 帳號載入雲端存檔！`);
        return;
      }

      // Auto-resolve without popup if one side is strictly ahead on all key progress metrics
      const sl = this.summarizeSave(localSave);
      const sc = this.summarizeSave(cloudNormalized);
      const localAheadOrEq =
        sl.stage >= sc.stage &&
        sl.stars >= sc.stars &&
        sl.medals >= sc.medals &&
        sl.points >= sc.points &&
        sl.bestWave >= sc.bestWave &&
        sl.vetXp >= sc.vetXp;
      const cloudAheadOrEq =
        sc.stage >= sl.stage &&
        sc.stars >= sl.stars &&
        sc.medals >= sl.medals &&
        sc.points >= sl.points &&
        sc.bestWave >= sl.bestWave &&
        sc.vetXp >= sl.vetXp;

      if (localAheadOrEq && !cloudAheadOrEq) {
        await this.uploadSaveNow(this.engine.saveData);
        return;
      }
      if (cloudAheadOrEq && !localAheadOrEq) {
        this.suppressNextUpload = true;
        this.engine.applySaveData(cloudNormalized);
        this.suppressNextUpload = false;
        this.status = 'synced';
        this.onAuthChange(this.user, this.status);
        this.onToast('☁️ 已自動同步較新的雲端存檔！');
        return;
      }

      // Genuine cross-device divergence -> let user choose safely!
      this.onSyncConflict({
        localSave,
        cloudSave: cloudNormalized,
        useCloud: () => {
          this.suppressNextUpload = true;
          this.engine.applySaveData(cloudNormalized);
          this.suppressNextUpload = false;
          this.status = 'synced';
          this.onAuthChange(this.user, this.status);
          this.onToast('☁️ 已套用雲端存檔！');
        },
        useLocal: async () => {
          await this.uploadSaveNow(this.engine.saveData);
          this.onToast('☁️ 已將本地存檔上傳覆蓋至雲端！');
        },
      });
    } catch (err) {
      console.warn('Cloud sync error:', err);
      this.status = 'error';
      this.onAuthChange(this.user, this.status);
      this.onToast('⚠️ 雲端存檔讀取失敗（請確認 Firestore 已建立且安全規則允許讀寫）');
    }
  }

  scheduleSave(saveData) {
    if (!this.ready || !this.user || this.suppressNextUpload) return;
    clearTimeout(this.saveDebounce);
    this.status = 'syncing';
    this.onAuthChange(this.user, this.status);
    this.saveDebounce = setTimeout(() => {
      this.uploadSaveNow(saveData);
    }, 900);
  }

  async uploadSaveNow(saveData) {
    if (!this.ready || !this.db || !this.user) return;
    try {
      const uid = this.user.uid;
      const displayName = this.user.displayName || '盟軍指揮官';
      const photoURL = this.user.photoURL || '';
      const nowTs = window.firebase.firestore.FieldValue.serverTimestamp();

      await this.db
        .collection('users')
        .doc(uid)
        .set(
          {
            displayName,
            photoURL,
            saveData: JSON.parse(JSON.stringify(saveData)),
            updatedAt: nowTs,
          },
          { merge: true }
        );

      // Update Global Endless Leaderboard if player has a wave record
      const bestWave = saveData.bestEndlessWave || 0;
      const sum = this.summarizeSave(saveData);
      if (bestWave > 0 || sum.stars > 0) {
        await this.db
          .collection('leaderboard')
          .doc(uid)
          .set(
            {
              uid,
              displayName,
              photoURL,
              bestWave,
              totalStars: sum.stars,
              unlockedStage: sum.stage,
              updatedAt: nowTs,
            },
            { merge: true }
          );
      }

      this.status = 'synced';
      this.onAuthChange(this.user, this.status);
    } catch (err) {
      console.warn('Cloud upload failed:', err);
      this.status = 'error';
      this.onAuthChange(this.user, this.status);
    }
  }

  async fetchLeaderboard(limit = 15) {
    if (!this.ready || !this.db) return [];
    try {
      const snap = await this.db
        .collection('leaderboard')
        .orderBy('bestWave', 'desc')
        .limit(limit)
        .get();
      const rows = [];
      snap.forEach((doc) => rows.push(doc.data()));
      return rows;
    } catch (err) {
      console.warn('Leaderboard fetch failed:', err);
      return [];
    }
  }
}

window.WWIIStick.CloudManager = CloudManager;
