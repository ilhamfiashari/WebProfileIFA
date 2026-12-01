import styles from "./About.module.css";
import cockpitStyles from "./AboutCockpit.module.css";

export default function AboutLoading() {
  return (
    <div className={styles.page} aria-busy="true" aria-live="polite">
      <section className={styles.hero} aria-label="Loading about page">
        <div className={cockpitStyles.cockpit}>
          <div className={cockpitStyles.viewport}>
            <div className={cockpitStyles.stage}>
              <div className={cockpitStyles.sceneLoader} data-ready="false">
                <div className={cockpitStyles.sceneLoaderGrid} aria-hidden="true" />
                <div className={cockpitStyles.sceneLoaderCard}>
                  <div className={cockpitStyles.sceneLoaderRadar} aria-hidden="true">
                    <svg className={cockpitStyles.sceneLoaderRing} viewBox="0 0 80 80" fill="none">
                      <circle cx="40" cy="40" r="34" className={cockpitStyles.sceneLoaderTrack} />
                      <circle cx="40" cy="40" r="24" className={cockpitStyles.sceneLoaderInnerTrack} />
                      <circle cx="40" cy="40" r="34" className={cockpitStyles.sceneLoaderArc} />
                    </svg>
                    <span className={cockpitStyles.sceneLoaderSweep} />
                    <svg className={cockpitStyles.sceneLoaderJet} viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2.5 14.3 10l6.2 4.2v2L14.3 14l-.7 5.2 2.2 1.5V22L12 20.8 8.2 22v-1.3l2.2-1.5L9.7 14l-6.2 2.2v-2L9.7 10 12 2.5Z" />
                    </svg>
                  </div>
                  <div className={cockpitStyles.sceneLoaderMeta}>
                    <span className={cockpitStyles.sceneLoaderTitle}>F-35 · IFA</span>
                    <span className={cockpitStyles.sceneLoaderSub}>Initializing…</span>
                    <div className={styles.routeLoaderBar} aria-hidden="true">
                      <span className={styles.routeLoaderBarFill} />
                    </div>
                  </div>
                </div>
              </div>
              <div className={cockpitStyles.readingScrim} aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className={styles.intro} aria-hidden="true">
          <span className={`${styles.skeletonBlock} ${styles.skeletonLogo}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonHeading}`} style={{ marginTop: 14, width: 220, height: 30 }} />
          <span className={styles.brandStroke} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonLine}`} style={{ marginTop: 16 }} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonLine}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonLineShort}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonButton}`} />
        </div>
        <div className={cockpitStyles.footer} aria-hidden="true">
          <div className={cockpitStyles.sceneTools}>
            <span className={styles.skeletonBlock} style={{ width: 150, height: 18 }} />
            <span className={styles.skeletonBlock} style={{ width: 132, height: 40, borderRadius: 8 }} />
            <div className={cockpitStyles.toolActions}>
              <span className={styles.skeletonBlock} style={{ width: 120, height: 40, borderRadius: 8 }} />
              <span className={styles.skeletonBlock} style={{ width: 140, height: 40, borderRadius: 8 }} />
              <span className={styles.skeletonBlock} style={{ width: 84, height: 40, borderRadius: 8 }} />
            </div>
          </div>
        </div>
      </section>

      <div className={styles.overview} aria-hidden="true">
        <section className={`${styles.card} ${styles.aboutCard}`}>
          <span className={`${styles.skeletonBlock} ${styles.skeletonHeading}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonEduRow}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonEduRow}`} />
        </section>
        <section className={`${styles.card} ${styles.focusCard}`}>
          <span className={`${styles.skeletonBlock} ${styles.skeletonHeading}`} />
          <div className={styles.focusGrid}>
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className={`${styles.skeletonBlock} ${styles.skeletonFocusItem}`} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
