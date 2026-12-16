package br.com.buscadordehinos.app;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;
import java.util.zip.*;

public final class LabBundleTest {
    static final String FP="a".repeat(64), REV="b".repeat(40);
    static byte[] zip(Set<String> names) throws Exception {
        ByteArrayOutputStream buf=new ByteArrayOutputStream();
        try(ZipOutputStream z=new ZipOutputStream(buf)) { for(String n:names){z.putNextEntry(new ZipEntry(n));z.write("fixture".getBytes(StandardCharsets.UTF_8));z.closeEntry();} }
        return buf.toByteArray();
    }
    static LabBundle.Manifest manifest(byte[] z,String fp,String hash)throws Exception{
        return new LabBundle.Manifest(new ByteArrayInputStream(("format=1\nrevision="+REV+"\nnative="+fp+"\nsha256="+hash+"\nbytes="+z.length+"\n").getBytes(StandardCharsets.UTF_8)),FP);
    }
    interface Checked {void run()throws Exception;}
    static void reject(Checked c)throws Exception {try{c.run();}catch(IOException e){return;}throw new AssertionError("Expected rejection");}
    public static void main(String[] args)throws Exception{
        File root=Files.createTempDirectory("lab-bundle").toFile();
        try{
            byte[] good=zip(LabBundle.REQUIRED);String hash=LabBundle.sha256(good);
            LabBundle.Manifest m=manifest(good,FP,hash);
            File dest=new File(root,"valid");LabBundle.extract(good,m,dest);
            if(!LabBundle.complete(dest,FP)||LabBundle.complete(dest,"c".repeat(64)))throw new AssertionError("Compatibility");
            reject(()->manifest(good,"c".repeat(64),hash));
            reject(()->LabBundle.extract(good,manifest(good,FP,"c".repeat(64)),new File(root,"bad-digest")));
            for(String illegal:Arrays.asList("../colecao.json", "colecao.json","model.onnx","/index.html","sub/app.js")){
                Set<String> entries=new HashSet<>(LabBundle.REQUIRED);entries.add(illegal);byte[] bad=zip(entries);
                File invalid=new File(root,"bad-"+UUID.randomUUID());
                reject(()->LabBundle.extract(bad,manifest(bad,FP,LabBundle.sha256(bad)),invalid));
                if(LabBundle.complete(invalid,FP))throw new AssertionError("Partial activation");
            }
            byte[] missing=zip(Collections.singleton("index.html"));
            reject(()->LabBundle.extract(missing,manifest(missing,FP,LabBundle.sha256(missing)),new File(root,"missing")));
            if(!LabBundle.complete(dest,FP))throw new AssertionError("Original revision lost");
            System.out.println("LabBundle: integridade, compatibilidade, ZIP traversal, pacote incompleto e preservacao aprovados.");
        }finally{LabBundle.delete(root);}
    }
}
