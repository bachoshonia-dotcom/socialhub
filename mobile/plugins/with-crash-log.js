// Records native (Java/Kotlin) crashes to <filesDir>/last-crash.txt before Android closes the app,
// so the next launch can show what went wrong (see src/lib/crash.tsx).
const { withMainApplication } = require("expo/config-plugins");

const MARKER = "// socialhub-crash-log";
const HANDLER = `
    ${MARKER}
    run {
      val previous = Thread.getDefaultUncaughtExceptionHandler()
      Thread.setDefaultUncaughtExceptionHandler { thread, error ->
        try {
          java.io.File(filesDir, "last-crash.txt").writeText(
            "\${java.util.Date()}\\n\${thread.name}\\n\${android.util.Log.getStackTraceString(error)}".take(20000)
          )
        } catch (_: Throwable) {}
        previous?.uncaughtException(thread, error)
      }
    }`;

module.exports = function withCrashLog(config) {
  return withMainApplication(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (cfg.modResults.language !== "kt") throw new Error("with-crash-log: expected MainApplication.kt");
    if (!src.includes(MARKER)) {
      const anchor = "super.onCreate()";
      if (!src.includes(anchor)) throw new Error("with-crash-log: super.onCreate() not found");
      cfg.modResults.contents = src.replace(anchor, anchor + HANDLER);
    }
    return cfg;
  });
};
