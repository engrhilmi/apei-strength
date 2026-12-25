#!/usr/bin/env node
/* Generated only for signed standard Android builds; no credentials included. */
const fs=require("fs"),path=require("path"),[repo,edition]=process.argv.slice(2);
if(!/^[\w.-]+\/[\w.-]+$/.test(repo||"")||!["own","demo","full"].includes(edition))throw Error("Invalid repository or edition");
const root=path.resolve(__dirname,"../packaging/capacitor/android/app/src/main"),pkg="com.strengthportal.app",java=path.join(root,"java",...pkg.split("."));
const manifest=path.join(root,"AndroidManifest.xml"),main=path.join(java,"MainActivity.java");
let s=fs.readFileSync(main,"utf8");
if(!s.includes("PortalUpdatePlugin.class")) {
 if(!/extends BridgeActivity\s*\{/.test(s))throw Error("Unexpected MainActivity template");
 s=s.replace(/extends BridgeActivity\s*\{/,"extends BridgeActivity {\n  @Override public void onCreate(android.os.Bundle savedInstanceState) {\n    registerPlugin(PortalUpdatePlugin.class);\n    super.onCreate(savedInstanceState);\n  }");
 fs.writeFileSync(main,s);
}
let xml=fs.readFileSync(manifest,"utf8");
if(!xml.includes("PortalUpdateProvider")){
 xml=xml.replace("</application>",'<provider android:name=".PortalUpdateProvider" android:authorities="${applicationId}.spupdates" android:exported="false" android:grantUriPermissions="true"><meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/sp_update_paths" /></provider>\n</application>');
 xml=xml.replace("</manifest>",'<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n</manifest>');
 fs.writeFileSync(manifest,xml);
}
fs.mkdirSync(path.join(root,"res/xml"),{recursive:true});fs.writeFileSync(path.join(root,"res/xml/sp_update_paths.xml"),'<?xml version="1.0" encoding="utf-8"?><paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="updates" path="spupdates/" /></paths>');
fs.writeFileSync(path.join(java,"PortalUpdateProvider.java"),"package "+pkg+";\npublic class PortalUpdateProvider extends androidx.core.content.FileProvider {}\n");
let template=fs.readFileSync(path.join(__dirname,"assets/PortalUpdatePlugin.java"),"utf8").replaceAll("__REPO__",repo).replaceAll("__EDITION__",edition);fs.writeFileSync(path.join(java,"PortalUpdatePlugin.java"),template);
console.log("Configured Android managed update channel "+edition);
