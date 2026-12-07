package org.betterboard.app

import android.app.Application
import coil.ImageLoader
import coil.ImageLoaderFactory
import okhttp3.OkHttpClient
import org.betterboard.app.data.api.ChanClient
import org.betterboard.app.data.api.createChanImageLoader
import org.betterboard.app.data.api.createChanMediaOkHttpClient
import org.betterboard.app.data.storage.PreferencesStore

class BetterBoardApplication : Application(), ImageLoaderFactory {
    val mediaOkHttpClient: OkHttpClient by lazy { createChanMediaOkHttpClient() }
    val chanClient: ChanClient by lazy { ChanClient() }
    val preferencesStore: PreferencesStore by lazy { PreferencesStore(this) }

    override fun newImageLoader(): ImageLoader =
        createChanImageLoader(this, mediaOkHttpClient)
}
