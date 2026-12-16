package br.com.buscadordehinos.app;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Private, fully verified web bundle; no executable native code or user data. */
final class LabBundle {
    static final String CHANNEL = "https://raw.githubusercontent.com/pabloerlis/Buscador-de-Hinos/lab-updates/";
    static final long MAX_ZIP = 16_000_000, MAX_TOTAL = 40_000_000, MAX_FILE = 12_000_000;
    static final Set<String> DATA = new HashSet<>(Arrays.asList("bible-graph.json", "bible-narratives.json", "harrier-conformance.json", "lexical-pt.json", "scripture-pt.json", "semantic-bridge.json", "semantic-db.json", "semantic-stories.json", "manifest.webmanifest", "harrier-tokenizers-LICENSE.txt"));
    static final Set<String> REQUIRED = new HashSet<>(Arrays.asList("index.html", "app.js", "offline-api.js", "about.js", "style.css", "appearance.js", "appearance.css", "polished-ui.css", "workspace-ui.css", "semantic-engine.js", "semantic-db.json", "semantic-stories.json", "semantic-bridge.json", "lexical-pt.json", "scripture-pt.json", "bible-graph.json", "harrier-tokenizers.js", "harrier-tokenizers-LICENSE.txt", "harrier-conformance.json"));
    static boolean revision(String s) { return s != null && s.matches("[0-9a-f]{40}"); }
    static boolean asset(String s) { return s != null && (DATA.contains(s) || s.matches("[A-Za-z0-9][A-Za-z0-9_-]{0,95}\\.(html|js|css|svg|png|webp|woff2)")); }
    static final class Manifest {
        final String revision, fingerprint, hash; final long bytes;
        Manifest(InputStream input, String expectedFingerprint) throws Exception {
            Properties p = new Properties(); p.load(new InputStreamReader(input, StandardCharsets.UTF_8));
            revision = p.getProperty("revision"); fingerprint = p.getProperty("native"); hash = p.getProperty("sha256");
            if (!"1".equals(p.getProperty("format")) || !revision(revision) || fingerprint == null || !fingerprint.matches("[0-9a-f]{64}") || hash == null || !hash.matches("[0-9a-f]{64}")) throw new IOException("Manifesto inválido.");
            if (!fingerprint.equals(expectedFingerprint)) throw new IOException("Esta revisão exige um APK mais recente; versão instalada preservada.");
            try { bytes = Long.parseLong(p.getProperty("bytes", "")); } catch (NumberFormatException e) { throw new IOException("Tamanho inválido."); }
            if (bytes < 1 || bytes > MAX_ZIP) throw new IOException("Pacote excede o limite.");
        }
    }
    static InputStream open(String name) throws IOException {
        if (!"manifest.properties".equals(name) && !"bundle.zip".equals(name)) throw new IOException("Arquivo não autorizado.");
        HttpURLConnection c = (HttpURLConnection) new URL(CHANNEL + name + "?t=" + System.currentTimeMillis()).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(20000); c.setInstanceFollowRedirects(false); c.setUseCaches(false);
        try {
            int status = c.getResponseCode();
            if (status != 200) throw new IOException("Canal de laboratório indisponível (HTTP " + status + ").");
            InputStream stream = c.getInputStream();
            return new FilterInputStream(stream) { @Override public void close() throws IOException { try { super.close(); } finally { c.disconnect(); } } };
        } catch (IOException e) { c.disconnect(); throw e; }
    }
    static byte[] bounded(InputStream in, long limit) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
        while ((n=in.read(b))!=-1) { if (out.size()+n>limit) throw new IOException("Arquivo excede o limite."); out.write(b,0,n); }
        return out.toByteArray();
    }
    static String sha256(byte[] data) throws Exception {
        byte[] hash=MessageDigest.getInstance("SHA-256").digest(data); StringBuilder s=new StringBuilder();
        for(byte b:hash) s.append(String.format(Locale.ROOT,"%02x",b&255)); return s.toString();
    }
    static void extract(byte[] zip, Manifest manifest, File dest) throws Exception {
        if (zip.length != manifest.bytes || !sha256(zip).equals(manifest.hash)) throw new IOException("Integridade do pacote não confere; tente novamente.");
        if (!dest.mkdir()) throw new IOException("Pasta temporária indisponível.");
        Set<String> seen = new HashSet<>(); long total=0;
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(zip))) {
            ZipEntry e; byte[] buffer = new byte[8192];
            while ((e=z.getNextEntry())!=null) {
                String name=e.getName();
                if (e.isDirectory() || !asset(name) || !seen.add(name) || seen.size()>160) throw new IOException("Entrada de pacote não permitida: "+name);
                File target=new File(dest,name); long size=0;
                try (FileOutputStream out=new FileOutputStream(target)) { int n;
                    while((n=z.read(buffer))!=-1) { size+=n; total+=n; if(size>MAX_FILE||total>MAX_TOTAL)throw new IOException("Pacote expandido excede o limite."); out.write(buffer,0,n); }
                    if(size==0)throw new IOException("Asset vazio: "+name);
                    out.getFD().sync();
                }
                z.closeEntry();
            }
        }
        if (!seen.containsAll(REQUIRED)) throw new IOException("Pacote incompleto.");
        try (FileOutputStream out=new FileOutputStream(new File(dest,".complete"))) { out.write(manifest.fingerprint.getBytes(StandardCharsets.UTF_8)); out.getFD().sync(); }
    }
    static boolean complete(File dir, String fingerprint) {
        if (dir==null||!dir.isDirectory())return false;
        try (InputStream in = new FileInputStream(new File(dir,".complete"))) {
            if(!fingerprint.equals(new String(bounded(in,128),StandardCharsets.UTF_8)))return false;
            for(String s:REQUIRED)if(!new File(dir,s).isFile()||new File(dir,s).length()==0)return false;
            return true;
        } catch(IOException e){return false;}
    }
    static void delete(File file) {
        File[] list=file.listFiles(); if(list!=null)for(File child:list)delete(child); file.delete();
    }
}
