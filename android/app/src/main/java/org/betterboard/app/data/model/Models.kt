package org.betterboard.app.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class BoardSummary(
    val board: String,
    val title: String,
)

@Serializable
data class RawPost(
    val no: Long,
    val sticky: Int? = null,
    val now: String? = null,
    val time: Long,
    val name: String? = null,
    val trip: String? = null,
    val id: String? = null,
    val capcode: String? = null,
    @SerialName("country_name")
    val countryName: String? = null,
    val sub: String? = null,
    val com: String? = null,
    val tim: Long? = null,
    val filename: String? = null,
    val ext: String? = null,
    val fsize: Long? = null,
    val w: Int? = null,
    val h: Int? = null,
    val replies: Int? = null,
    val images: Int? = null,
    val filedeleted: Int? = null,
) {
    val hasMedia: Boolean
        get() = tim != null && !ext.isNullOrEmpty() && (filedeleted ?: 0) == 0

    val isVideo: Boolean
        get() = ext.equals(".webm", ignoreCase = true) || ext.equals(".mp4", ignoreCase = true)

    val isSticky: Boolean
        get() = sticky == 1
}

data class ThreadFetchResult(
    val board: String,
    val threadId: Long,
    val posts: List<RawPost>,
    val notModified: Boolean,
    val archivedOrMissing: Boolean,
)

sealed interface CommentToken {
    data class Text(val text: String) : CommentToken
    data class Greentext(val text: String) : CommentToken
    data class Quotelink(
        val postNo: Long,
        val crossBoard: String? = null,
        val crossThread: Long? = null,
        val isOp: Boolean = false,
        val isDead: Boolean = false,
    ) : CommentToken

    data class Spoiler(val children: List<CommentToken>) : CommentToken
    data class Code(val text: String) : CommentToken
    data object LineBreak : CommentToken
}

data class ThreadNode(
    val post: RawPost,
    val tokens: List<CommentToken>,
    val parentNo: Long?,
    val quotedNos: List<Long>,
    val backlinkNos: List<Long>,
    val children: List<ThreadNode>,
    val depth: Int,
    val descendantCount: Int,
    val isNew: Boolean,
)

data class ThreadTree(
    val op: ThreadNode,
    val topLevelReplies: List<ThreadNode>,
    val byNo: Map<Long, ThreadNode>,
    val mediaPosts: List<RawPost>,
    val totalReplies: Int,
    val totalImages: Int,
    val uniquePosters: Int,
)

enum class CatalogViewMode {
    FEED,
    GRID,
}

enum class CatalogSort {
    BUMP,
    REPLIES,
    NEWEST,
    IMAGES,
}

enum class ThreadSort {
    NEWEST,
    CHRONOLOGICAL,
    MOST_REPLIED,
}

enum class ThreadLayout {
    THREADED,
    FLAT,
}

sealed interface AppDestination {
    val board: String

    data class Catalog(override val board: String) : AppDestination
    data class Thread(override val board: String, val threadId: Long) : AppDestination
}

@Serializable
data class SavedThread(
    val board: String,
    val threadId: Long,
    val subject: String,
    val replies: Int,
    val savedAt: Long,
)

data class ThreadFilterState(
    val query: String = "",
    val mediaOnly: Boolean = false,
    val posterId: String? = null,
)

sealed interface LoadState<out T> {
    data object Loading : LoadState<Nothing>
    data class Content<T>(val data: T, val isRefreshing: Boolean = false) : LoadState<T>
    data class Error(val message: String) : LoadState<Nothing>
}
