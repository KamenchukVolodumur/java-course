package pl.mini.bkp;

/**
 * bkp backup  &lt;source&gt; &lt;backup-dir&gt;
 * bkp list    &lt;backup-dir&gt;
 * bkp restore &lt;backup-dir&gt; &lt;number&gt; &lt;target&gt;
 * bkp watch   &lt;source&gt; &lt;backup-dir&gt;
 */
public class Bkp {

    public static void main(String[] args) {
        // TODO: parse the command and the paths (~ and relative paths), call ZipBackup / ZipRestore / Watcher;
        //  list prints the backups (size, time, owner, attributes) and the file stores
        System.err.println("usage: bkp backup|list|restore|watch ...");
    }
}
