package org.betterboard.app

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import org.betterboard.app.ui.BetterBoardApp
import org.betterboard.app.ui.BetterBoardViewModel
import org.betterboard.app.ui.theme.BetterBoardTheme

class MainActivity : ComponentActivity() {
    private val viewModel: BetterBoardViewModel by viewModels {
        val app = application as BetterBoardApplication
        BetterBoardViewModel.Factory(app.chanClient, app.preferencesStore)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)

        val app = application as BetterBoardApplication
        setContent {
            BetterBoardTheme {
                BetterBoardApp(
                    viewModel = viewModel,
                    mediaOkHttpClient = app.mediaOkHttpClient,
                )
            }
        }
    }
}
