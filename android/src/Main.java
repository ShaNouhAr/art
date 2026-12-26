package fr.shanouhar.art;

import android.app.Activity;
import android.content.*;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.*;
import android.support.customtabs.ICustomTabsService;
import android.widget.Toast;

public final class Main extends Activity implements ServiceConnection {
    private static final String SERVICE = "android.support.customtabs.action.CustomTabsService";
    private final Handler timer = new Handler(Looper.getMainLooper());
    private boolean bound, launched;
    private String browser;
    private final Binder callback = new Binder() {
        @Override public String getInterfaceDescriptor() { return "android.support.customtabs.ICustomTabsCallback"; }
        @Override protected boolean onTransact(int code, Parcel data, Parcel reply, int flags) throws RemoteException {
            if (code < FIRST_CALL_TRANSACTION || code > LAST_CALL_TRANSACTION)
                return super.onTransact(code, data, reply, flags);
            data.enforceInterface(getInterfaceDescriptor());
            if (reply != null) { reply.writeNoException(); reply.writeInt(0); }
            return true;
        }
    };
    private Intent page() { return new Intent(Intent.ACTION_VIEW, Uri.parse("https://art.shanouhar.fr/?source=apk")); }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ResolveInfo def = getPackageManager().resolveActivity(page(), android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
        Intent service = new Intent(SERVICE);
        for (ResolveInfo r : getPackageManager().queryIntentServices(service, 0)) {
            String name = r.serviceInfo.packageName;
            if (def != null && name.equals(def.activityInfo.packageName)) { browser = name; break; }
            if (name.equals("com.android.chrome")) browser = name;
        }
        try { bound = browser != null && bindService(service.setPackage(browser), this, BIND_AUTO_CREATE); }
        catch (SecurityException ignored) { bound = false; }
        if (bound) timer.postDelayed(() -> launch(false), 2500); else launch(false);
    }
    @Override public void onServiceConnected(ComponentName name, IBinder binder) {
        try {
            ICustomTabsService service = ICustomTabsService.Stub.asInterface(binder);
            service.warmup(0);
            launch(service.newSession(callback));
        } catch (RemoteException | RuntimeException e) { launch(false); }
    }
    @Override public void onServiceDisconnected(ComponentName name) { launch(false); }
    private void launch(boolean trusted) {
        if (launched || isFinishing()) return;
        launched = true;
        Intent intent = page();
        if (trusted) {
            Bundle extras = new Bundle();
            extras.putBinder("android.support.customtabs.extra.SESSION", callback);
            intent.setPackage(browser).putExtras(extras)
                .putExtra("android.support.customtabs.extra.LAUNCH_AS_TRUSTED_WEB_ACTIVITY", true)
                .putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xffe30b5c);
        }
        try { startActivity(intent); }
        catch (ActivityNotFoundException e) {
            try { startActivity(page()); } catch (ActivityNotFoundException missing) {
                Toast.makeText(this, "Installe un navigateur pour ouvrir Art.", Toast.LENGTH_LONG).show();
            }
        }
        finish();
    }
    @Override protected void onDestroy() {
        timer.removeCallbacksAndMessages(null);
        if (bound) unbindService(this);
        super.onDestroy();
    }
}
