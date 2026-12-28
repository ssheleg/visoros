import com.android.apksig.ApkSigner;
import java.io.File;
import java.util.List;
import sun.security.tools.keytool.CertAndKeyGen;
import sun.security.x509.X500Name;

/** Local trials only. Discard the one-use identity when this process exits. */
public class SignLab {
    public static void main(String[] args) throws Exception {
        CertAndKeyGen pair = new CertAndKeyGen("RSA","SHA256withRSA");
        pair.generate(3072);
        var cert = pair.getSelfCertificate(new X500Name("CN=Visor Home Local Test"), 3650L*86400);
        var identity = new ApkSigner.SignerConfig.Builder("trial", pair.getPrivateKey(), List.of(cert)).build();
        new ApkSigner.Builder(List.of(identity))
            .setInputApk(new File(args[0])).setOutputApk(new File(args[1]))
            .setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true)
            .setV4SigningEnabled(false).build().sign();
    }
}
