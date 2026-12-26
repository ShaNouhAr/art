package android.support.customtabs;
interface ICustomTabsService {
    boolean warmup(long flags) = 1;
    boolean newSession(IBinder callback) = 2;
}
