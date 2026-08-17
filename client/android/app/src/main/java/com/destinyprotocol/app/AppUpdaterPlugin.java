package com.destinyprotocol.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String UPDATE_FILE_NAME = "destiny-update.apk";
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void downloadUpdate(PluginCall call) {
        String downloadUrl = call.getString("url");

        if (!isAllowedDownloadUrl(downloadUrl)) {
            call.reject("The update URL is not an approved GitHub release URL.");
            return;
        }

        downloadExecutor.execute(() -> downloadApk(call, downloadUrl));
    }

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", canInstallPackages());
        call.resolve(result);
    }

    @PluginMethod
    public void requestInstallPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || canInstallPackages()) {
            JSObject result = new JSObject();
            result.put("opened", false);
            call.resolve(result);
            return;
        }

        Intent intent = new Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:" + getContext().getPackageName())
        );
        getActivity().startActivity(intent);

        JSObject result = new JSObject();
        result.put("opened", true);
        call.resolve(result);
    }

    @PluginMethod
    public void installDownloadedUpdate(PluginCall call) {
        if (!canInstallPackages()) {
            call.reject("Install permission has not been granted.", "INSTALL_PERMISSION_REQUIRED");
            return;
        }

        File apk = getUpdateFile();
        if (!apk.isFile() || apk.length() == 0) {
            call.reject("The downloaded update could not be found.");
            return;
        }

        Uri apkUri = FileProvider.getUriForFile(
            getContext(),
            getContext().getPackageName() + ".fileprovider",
            apk
        );

        Intent installIntent = new Intent(Intent.ACTION_VIEW);
        installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(installIntent);

        JSObject result = new JSObject();
        result.put("opened", true);
        call.resolve(result);
    }

    private void downloadApk(PluginCall call, String downloadUrl) {
        File updateFile = getUpdateFile();
        File partialFile = new File(updateFile.getParentFile(), UPDATE_FILE_NAME + ".part");
        HttpURLConnection connection = null;

        try {
            File updateDirectory = updateFile.getParentFile();
            if (updateDirectory == null || (!updateDirectory.exists() && !updateDirectory.mkdirs())) {
                throw new IllegalStateException("Unable to create the update directory.");
            }

            if (partialFile.exists() && !partialFile.delete()) {
                throw new IllegalStateException("Unable to replace the previous partial update.");
            }

            URL url = new URL(downloadUrl);
            connection = (HttpURLConnection) url.openConnection();
            connection.setInstanceFollowRedirects(true);
            connection.setConnectTimeout(30_000);
            connection.setReadTimeout(60_000);
            connection.setRequestProperty("Accept", "application/octet-stream");
            connection.setRequestProperty("User-Agent", "Destiny-Protocol-Android-Updater");
            connection.connect();

            int statusCode = connection.getResponseCode();
            if (statusCode < 200 || statusCode >= 300) {
                throw new IllegalStateException("GitHub returned HTTP " + statusCode + ".");
            }

            long totalBytes = connection.getContentLengthLong();
            long downloadedBytes = 0;
            long lastProgressUpdate = 0;

            try (
                InputStream input = new BufferedInputStream(connection.getInputStream());
                FileOutputStream output = new FileOutputStream(partialFile)
            ) {
                byte[] buffer = new byte[16 * 1024];
                int bytesRead;

                while ((bytesRead = input.read(buffer)) != -1) {
                    output.write(buffer, 0, bytesRead);
                    downloadedBytes += bytesRead;

                    long now = System.currentTimeMillis();
                    if (now - lastProgressUpdate >= 200) {
                        publishProgress(downloadedBytes, totalBytes);
                        lastProgressUpdate = now;
                    }
                }

                output.flush();
            }

            if (downloadedBytes == 0) {
                throw new IllegalStateException("GitHub returned an empty update file.");
            }

            if (updateFile.exists() && !updateFile.delete()) {
                throw new IllegalStateException("Unable to replace the previous update.");
            }

            if (!partialFile.renameTo(updateFile)) {
                throw new IllegalStateException("Unable to finalize the downloaded update.");
            }

            publishProgress(downloadedBytes, downloadedBytes);

            JSObject result = new JSObject();
            result.put("downloaded", true);
            result.put("bytes", downloadedBytes);
            call.resolve(result);
        } catch (Exception error) {
            if (partialFile.exists()) {
                partialFile.delete();
            }
            call.reject("Update download failed: " + error.getMessage(), error);
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private void publishProgress(long downloadedBytes, long totalBytes) {
        JSObject progress = new JSObject();
        progress.put("downloadedBytes", downloadedBytes);
        progress.put("totalBytes", totalBytes);
        progress.put(
            "percent",
            totalBytes > 0 ? Math.min(100, Math.round((downloadedBytes * 100f) / totalBytes)) : 0
        );
        notifyListeners("downloadProgress", progress);
    }

    private boolean canInstallPackages() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || getContext().getPackageManager().canRequestPackageInstalls();
    }

    private File getUpdateFile() {
        File externalCache = getContext().getExternalCacheDir();
        File cacheRoot = externalCache != null ? externalCache : getContext().getCacheDir();
        return new File(new File(cacheRoot, "updates"), UPDATE_FILE_NAME);
    }

    private boolean isAllowedDownloadUrl(String value) {
        if (value == null || value.trim().isEmpty()) {
            return false;
        }

        try {
            URL url = new URL(value);
            String host = url.getHost().toLowerCase(Locale.ROOT);
            return "https".equalsIgnoreCase(url.getProtocol())
                && ("github.com".equals(host) || host.endsWith(".github.com"));
        } catch (Exception ignored) {
            return false;
        }
    }
}
