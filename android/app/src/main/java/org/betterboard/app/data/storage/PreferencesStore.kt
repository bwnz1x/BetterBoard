package org.betterboard.app.data.storage

import android.content.Context
import android.content.SharedPreferences
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import org.betterboard.app.data.model.CatalogViewMode
import org.betterboard.app.data.model.SavedThread
import org.betterboard.app.data.model.ThreadLayout

val DEFAULT_PINNED_BOARDS: List<String> = listOf("g", "v", "a", "wg", "mu", "sci", "diy", "lit")

class PreferencesStore(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    fun getPinnedBoards(): List<String> {
        val raw = prefs.getString(KEY_PINNED_BOARDS, null) ?: return DEFAULT_PINNED_BOARDS
        return runCatching {
            json.decodeFromString<List<String>>(raw).takeIf { it.isNotEmpty() }
        }.getOrNull() ?: DEFAULT_PINNED_BOARDS
    }

    fun setPinnedBoards(boards: List<String>) {
        prefs.edit().putString(KEY_PINNED_BOARDS, json.encodeToString(boards)).apply()
    }

    fun getSavedThreads(): List<SavedThread> {
        val raw = prefs.getString(KEY_SAVED_THREADS, null) ?: return emptyList()
        return runCatching {
            json.decodeFromString<List<SavedThread>>(raw)
        }.getOrDefault(emptyList())
    }

    fun setSavedThreads(threads: List<SavedThread>) {
        prefs.edit().putString(KEY_SAVED_THREADS, json.encodeToString(threads)).apply()
    }

    fun getCatalogViewMode(): CatalogViewMode {
        val raw = prefs.getString(KEY_CATALOG_VIEW_MODE, null)
        return when (raw) {
            "grid", "GRID" -> CatalogViewMode.GRID
            "feed", "FEED" -> CatalogViewMode.FEED
            else -> CatalogViewMode.FEED
        }
    }

    fun setCatalogViewMode(mode: CatalogViewMode) {
        val serialized = if (mode == CatalogViewMode.GRID) "grid" else "feed"
        prefs.edit().putString(KEY_CATALOG_VIEW_MODE, serialized).apply()
    }

    fun getThreadLayout(): ThreadLayout {
        val raw = prefs.getString(KEY_THREAD_LAYOUT, null)
        return when (raw) {
            "flat", "FLAT" -> ThreadLayout.FLAT
            "threaded", "THREADED" -> ThreadLayout.THREADED
            else -> ThreadLayout.THREADED
        }
    }

    fun setThreadLayout(layout: ThreadLayout) {
        val serialized = if (layout == ThreadLayout.FLAT) "flat" else "threaded"
        prefs.edit().putString(KEY_THREAD_LAYOUT, serialized).apply()
    }

    fun getSfwMode(): Boolean = prefs.getBoolean(KEY_SFW_MODE, false)

    fun setSfwMode(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_SFW_MODE, enabled).apply()
    }

    private companion object {
        const val PREFS_NAME = "betterboard_prefs"
        const val KEY_PINNED_BOARDS = "betterboard:pinnedBoards:v1"
        const val KEY_SAVED_THREADS = "betterboard:savedThreads:v1"
        const val KEY_CATALOG_VIEW_MODE = "betterboard:catalogViewMode:v1"
        const val KEY_THREAD_LAYOUT = "betterboard:threadLayout:v1"
        const val KEY_SFW_MODE = "betterboard:sfwMode:v1"
    }
}
