package com.strengthportal.app;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.concurrent.Executors;
import org.json.JSONObject;

@CapacitorPlugin(name="PortalUpdate")
public class PortalUpdatePlugin extends Plugin {
    private static final String ROOT="https://github.com/__REPO__/releases/download/";
    private static final String EDITION="__EDITION__";
    private final java.util.concurrent.ExecutorService worker=Executors.newSingleThreadExecutor();
    private HttpURLConnection connect(String source) throws Exception {
        URL u=new URL(source);
        for(int n=0;n<6;n++){
            String host=u.getHost();
            if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||!(host.equals("github.com")||host.equals("release-assets.githubusercontent.com")||host.equals("objects.githubusercontent.com")||host.equals("github-releases.githubusercontent.com")))throw new IOException("Untrusted update host");
            HttpURLConnection c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(20000);c.setReadTimeout(60000);c.setRequestProperty("User-Agent","StrengthPortal-Update");c.setRequestProperty("Cache-Control","no-cache");
            int code=c.getResponseCode();if(code>=300&&code<400){String next=c.getHeaderField("Location");c.disconnect();if(next==null)throw new IOException("Invalid redirect");u=new URL(u,next);continue;}
            if(code!=200){c.disconnect();throw new IOException("Update server HTTP "+code);}return c;
        }throw new IOException("Too many redirects");
    }
    private long code(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
    private long installed() throws Exception{return code(getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0));}
    private JSONObject manifest() throws Exception{
        HttpURLConnection c=connect(ROOT+"managed-"+EDITION+"/update.json");
        try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>65536)throw new IOException("Invalid update manifest");out.write(buf,0,n);}
            JSONObject j=new JSONObject(out.toString("UTF-8"));if(!EDITION.equals(j.getString("edition"))||!j.getString("version").matches("[0-9]+\\.[0-9]+\\.[0-9]+"))throw new IOException("Wrong update channel");
            JSONObject a=j.getJSONObject("android");String expected=ROOT+"managed-"+EDITION+"-v"+j.getString("version")+"/Strength-Portal.apk";if(!expected.equals(a.getString("url"))||!a.getString("sha256").matches("[a-fA-F0-9]{64}"))throw new IOException("Invalid APK manifest");return j;
        }finally{c.disconnect();}
    }
    @PluginMethod public void check(PluginCall call){worker.execute(()->{try{JSONObject j=manifest();JSObject r=new JSObject();if(j.getJSONObject("android").getLong("versionCode")>installed()){r.put("version",j.getString("version"));r.put("required",j.optBoolean("required",true));}call.resolve(r);}catch(Exception e){call.reject(e.getMessage());}});}
    @PluginMethod public void install(PluginCall call){
        if(Build.VERSION.SDK_INT>=26&&!getContext().getPackageManager().canRequestPackageInstalls()){
            getActivity().runOnUiThread(()->{try{getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getContext().getPackageName())));JSObject r=new JSObject();r.put("permission",true);call.resolve(r);}catch(Exception e){call.reject(e.getMessage());}});return;
        }
        worker.execute(()->{File dest=null;try{
            JSONObject j=manifest(),a=j.getJSONObject("android");long target=a.getLong("versionCode");if(target<=installed())throw new IOException("No newer APK available");
            File dir=new File(getContext().getCacheDir(),"spupdates");if(!dir.exists()&&!dir.mkdirs())throw new IOException("Cannot create update folder");
            dest=new File(dir,"update.apk");MessageDigest md=MessageDigest.getInstance("SHA-256");HttpURLConnection c=connect(a.getString("url"));
            try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(dest)){byte[] b=new byte[65536];int n;long total=0;while((n=in.read(b))!=-1){total+=n;if(total>250L*1024*1024)throw new IOException("APK exceeds safety limit");out.write(b,0,n);md.update(b,0,n);}out.getFD().sync();}finally{c.disconnect();}
            StringBuilder hash=new StringBuilder();for(byte b:md.digest())hash.append(String.format(java.util.Locale.ROOT,"%02x",b&255));if(!hash.toString().equalsIgnoreCase(a.getString("sha256")))throw new IOException("APK integrity check failed");
            PackageInfo apk=getContext().getPackageManager().getPackageArchiveInfo(dest.getAbsolutePath(),0);
            if(apk==null||!getContext().getPackageName().equals(apk.packageName)||code(apk)!=target)throw new IOException("APK package or version mismatch");
            final Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".spupdates",dest);
            getActivity().runOnUiThread(()->{try{Intent intent=new Intent(Intent.ACTION_VIEW);intent.setDataAndType(uri,"application/vnd.android.package-archive");intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);getActivity().startActivity(intent);JSObject r=new JSObject();r.put("installer",true);call.resolve(r);}catch(Exception e){call.reject(e.getMessage());}});
        }catch(Exception e){if(dest!=null)dest.delete();call.reject(e.getMessage());}});
    }
}
