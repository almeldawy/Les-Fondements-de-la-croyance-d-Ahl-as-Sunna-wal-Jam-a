package fr.almeldawy.usulaqida;

import android.graphics.Color;
import android.os.Bundle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Barres d'Android (heure, batterie, navigation) aux couleurs du livre, avec des icônes claires
        int c = Color.parseColor("#5c4326");
        getWindow().getDecorView().setBackgroundColor(c);
        getWindow().setStatusBarColor(c);
        getWindow().setNavigationBarColor(c);
        WindowInsetsControllerCompat w = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        w.setAppearanceLightStatusBars(false);
        w.setAppearanceLightNavigationBars(false);
    }
}
