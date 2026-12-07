package org.betterboard.app.data.api

import android.content.Context
import android.os.Build
import coil.ImageLoader
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import coil.disk.DiskCache
import coil.memory.MemoryCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.Request
import org.betterboard.app.data.model.BoardSummary
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.model.ThreadFetchResult
import java.io.IOException
import java.util.concurrent.TimeUnit

const val CHAN_USER_AGENT = "BetterBoard/0.1 (Android)"
const val CHAN_REFERER = "https://boards.4chan.org/"
private const val CHAN_API_BASE = "https://a.4cdn.org"
private const val CHAN_MEDIA_BASE = "https://i.4cdn.org"
private const val JSON_CACHE_CAP = 200

fun validateBoardCode(board: String) {
    val valid = board.isNotEmpty() &&
        board.length <= 12 &&
        board.all { c -> (c in 'a'..'z') || (c in 'A'..'Z') || (c in '0'..'9') }
    if (!valid) {
        throw IllegalArgumentException("Invalid board code: $board")
    }
}

fun getThumbnailUrl(board: String, tim: Long): String =
    "$CHAN_MEDIA_BASE/$board/${tim}s.jpg"

fun getFullMediaUrl(board: String, tim: Long, ext: String): String =
    "$CHAN_MEDIA_BASE/$board/$tim$ext"

fun getExternalThreadUrl(board: String, threadId: Long, postNo: Long? = null): String {
    val base = "https://boards.4chan.org/$board/thread/$threadId"
    return if (postNo != null) "$base#p$postNo" else base
}

fun createChanMediaOkHttpClient(): OkHttpClient =
    OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .addInterceptor { chain ->
            val request = chain.request().newBuilder()
                .header("User-Agent", CHAN_USER_AGENT)
                .header("Referer", CHAN_REFERER)
                .build()
            chain.proceed(request)
        }
        .build()

fun createChanImageLoader(
    context: Context,
    mediaOkHttpClient: OkHttpClient = createChanMediaOkHttpClient(),
): ImageLoader =
    ImageLoader.Builder(context)
        .okHttpClient(mediaOkHttpClient)
        .components {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                add(ImageDecoderDecoder.Factory())
            } else {
                add(GifDecoder.Factory())
            }
        }
        .memoryCache {
            MemoryCache.Builder(context)
                .maxSizePercent(0.25)
                .build()
        }
        .diskCache {
            DiskCache.Builder()
                .directory(context.cacheDir.resolve("chan_image_cache"))
                .maxSizeBytes(128L * 1024L * 1024L)
                .build()
        }
        .crossfade(120)
        .build()

@Serializable
private data class BoardsEnvelope(
    val boards: List<BoardSummary> = emptyList(),
)

@Serializable
private data class CatalogPage(
    val threads: List<RawPost> = emptyList(),
)

@Serializable
private data class ThreadEnvelope(
    val posts: List<RawPost> = emptyList(),
)

private data class CachedJsonEntry(
    val lastModified: String?,
    val body: String,
)

private data class JsonResponse(
    val body: String,
    val notModified: Boolean,
)

class ChanClient(
    private val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build(),
    private val json: Json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    },
) {
    private val cacheLock = Any()
    private val jsonCache = LinkedHashMap<String, CachedJsonEntry>()

    suspend fun fetchBoards(): List<BoardSummary> {
        val response = getJson("$CHAN_API_BASE/boards.json")
        return json.decodeFromString<BoardsEnvelope>(response.body).boards
    }

    suspend fun fetchCatalog(board: String): List<RawPost> {
        validateBoardCode(board)
        val response = getJson("$CHAN_API_BASE/$board/catalog.json")
        val pages = json.decodeFromString<List<CatalogPage>>(response.body)
        return pages.flatMap { it.threads }
    }

    suspend fun fetchThread(board: String, threadId: Long): ThreadFetchResult {
        validateBoardCode(board)
        val url = "$CHAN_API_BASE/$board/thread/$threadId.json"
        return try {
            val response = getJson(url)
            val envelope = json.decodeFromString<ThreadEnvelope>(response.body)
            ThreadFetchResult(
                board = board,
                threadId = threadId,
                posts = envelope.posts,
                notModified = response.notModified,
                archivedOrMissing = false,
            )
        } catch (_: ThreadNotFoundException) {
            ThreadFetchResult(
                board = board,
                threadId = threadId,
                posts = emptyList(),
                notModified = false,
                archivedOrMissing = true,
            )
        }
    }

    private suspend fun getJson(url: String): JsonResponse = withContext(Dispatchers.IO) {
        val cachedEntry = synchronized(cacheLock) { jsonCache[url] }
        val requestBuilder = Request.Builder()
            .url(url)
            .header("User-Agent", CHAN_USER_AGENT)
        if (cachedEntry?.lastModified != null) {
            requestBuilder.header("If-Modified-Since", cachedEntry.lastModified)
        }

        httpClient.newCall(requestBuilder.build()).execute().use { response ->
            when (response.code) {
                304 -> {
                    if (cachedEntry != null) {
                        return@withContext JsonResponse(body = cachedEntry.body, notModified = true)
                    }
                    throw IOException("HTTP 304 without cached body for $url")
                }

                404 -> throw ThreadNotFoundException(url)

                in 200..299 -> {
                    val body = response.body?.string()
                        ?: throw IOException("Empty response body for $url")
                    val lastModified = response.header("Last-Modified")
                    synchronized(cacheLock) {
                        if (jsonCache.size >= JSON_CACHE_CAP && !jsonCache.containsKey(url)) {
                            jsonCache.clear()
                        }
                        jsonCache[url] = CachedJsonEntry(lastModified = lastModified, body = body)
                    }
                    JsonResponse(body = body, notModified = false)
                }

                else -> throw IOException("HTTP ${response.code} for $url")
            }
        }
    }
}

private class ThreadNotFoundException(url: String) : IOException("HTTP 404 for $url")
