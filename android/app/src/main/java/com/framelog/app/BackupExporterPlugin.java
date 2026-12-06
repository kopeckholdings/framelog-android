package com.framelog.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "BackupExporter")
public class BackupExporterPlugin extends Plugin {

    @PluginMethod
    public void saveBackup(PluginCall call) {
        String filename = call.getString("filename", "framelog-backup.json");
        String content = call.getString("content", "");
        if (content == null) {
            call.reject("Backup content is missing");
            return;
        }

        String safeName = (filename == null || filename.trim().isEmpty())
            ? "framelog-backup.json"
            : filename.trim();

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, safeName);

        try {
            startActivityForResult(call, intent, "handleCreateDocumentResult");
        } catch (ActivityNotFoundException ex) {
            shareViaFileProvider(call, safeName, content);
        }
    }

    @PluginMethod
    public void shareBackup(PluginCall call) {
        String filename = call.getString("filename", "framelog-backup.json");
        String content = call.getString("content", "");
        if (content == null) {
            call.reject("Backup content is missing");
            return;
        }
        shareViaFileProvider(call, filename, content);
    }

    @ActivityCallback
    public void handleCreateDocumentResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }

        if (
            result.getResultCode() != Activity.RESULT_OK ||
            result.getData() == null ||
            result.getData().getData() == null
        ) {
            JSObject ret = new JSObject();
            ret.put("saved", false);
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }

        Uri uri = result.getData().getData();
        String content = call.getString("content", "");
        if (content == null) {
            content = "";
        }

        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            if (out == null) {
                call.reject("Could not open destination file for writing");
                return;
            }
            out.write(content.getBytes(StandardCharsets.UTF_8));
            out.flush();

            JSObject ret = new JSObject();
            ret.put("saved", true);
            ret.put("cancelled", false);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Failed to write backup file: " + ex.getMessage(), ex);
        }
    }

    private void shareViaFileProvider(PluginCall call, String filename, String content) {
        try {
            String safeName = (filename == null || filename.trim().isEmpty())
                ? "framelog-backup.json"
                : filename.trim().replaceAll("[^a-zA-Z0-9._-]", "_");

            File cacheDir = getContext().getCacheDir();
            File outFile = new File(cacheDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
                fos.flush();
            }

            Uri contentUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                outFile
            );

            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("application/json");
            shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
            shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(shareIntent, "Export FrameLog Backup");
            getActivity().startActivity(chooser);

            JSObject ret = new JSObject();
            ret.put("saved", true);
            ret.put("shared", true);
            ret.put("cancelled", false);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Failed to share backup file: " + ex.getMessage(), ex);
        }
    }
}
