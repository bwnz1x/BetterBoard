package org.betterboard.app.data.parser

import org.betterboard.app.data.model.CatalogSort
import org.betterboard.app.data.model.CommentToken
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.model.ThreadFilterState
import org.betterboard.app.data.model.ThreadNode
import org.betterboard.app.data.model.ThreadSort
import org.betterboard.app.data.model.ThreadTree
import java.util.Locale
import kotlin.math.roundToLong

private val NAMED_ENTITIES = mapOf(
    "&amp;" to "&",
    "&lt;" to "<",
    "&gt;" to ">",
    "&quot;" to "\"",
    "&#039;" to "'",
    "&#39;" to "'",
    "&apos;" to "'",
    "&nbsp;" to " ",
)

private val NAMED_ENTITY_REGEX = Regex("&(?:amp|lt|gt|quot|apos|nbsp|#0?39);")
private val DEC_ENTITY_REGEX = Regex("&#(\\d+);")
private val HEX_ENTITY_REGEX = Regex("&#x([0-9a-fA-F]+);")
private val BR_REGEX = Regex("<br\\s*/?>", RegexOption.IGNORE_CASE)
private val WBR_REGEX = Regex("<wbr\\s*/?>", RegexOption.IGNORE_CASE)
private val TAG_REGEX = Regex("<[^>]+>")
private val HREF_REGEX = Regex("href=\"([^\"]+)\"", RegexOption.IGNORE_CASE)
private val SAME_THREAD_HREF = Regex("^#p(\\d+)$")
private val CROSS_BOARD_HREF = Regex("^/([a-z0-9]+)/thread/(\\d+)(?:#p(\\d+))?", RegexOption.IGNORE_CASE)
private val DEADLINK_CLASS = Regex("class=\"[^\"]*\\bdeadlink\\b[^\"]*\"", RegexOption.IGNORE_CASE)
private val QUOTE_CLASS = Regex("class=\"[^\"]*\\bquote\\b[^\"]*\"", RegexOption.IGNORE_CASE)
private val DEADLINK_NO_REGEX = Regex(">>(\\d+)")

data class ParsedComment(
    val tokens: List<CommentToken>,
    val quotedNos: List<Long>,
)

fun decodeHtmlEntities(input: String): String {
    if (!input.contains('&')) return input
    val named = NAMED_ENTITY_REGEX.replace(input) { m -> NAMED_ENTITIES[m.value] ?: m.value }
    val decimal = DEC_ENTITY_REGEX.replace(named) { m ->
        val cp = m.groupValues[1].toIntOrNull()
        if (cp != null && Character.isValidCodePoint(cp)) String(Character.toChars(cp)) else m.value
    }
    return HEX_ENTITY_REGEX.replace(decimal) { m ->
        val cp = m.groupValues[1].toIntOrNull(16)
        if (cp != null && Character.isValidCodePoint(cp)) String(Character.toChars(cp)) else m.value
    }
}

fun stripHtmlToPlainText(html: String?): String {
    if (html.isNullOrEmpty()) return ""
    val normalized = html
        .replace(BR_REGEX, "\n")
        .replace(WBR_REGEX, "")
        .replace(TAG_REGEX, "")
    return decodeHtmlEntities(normalized).trim()
}

fun parseCommentHtml(
    html: String?,
    opNo: Long,
    validPostNos: Set<Long>? = null,
): ParsedComment {
    if (html.isNullOrEmpty()) return ParsedComment(emptyList(), emptyList())
    val quoted = LinkedHashSet<Long>()
    val cleaned = html.replace(WBR_REGEX, "")
    val tokens = tokenize(cleaned, opNo, validPostNos, quoted)
    return ParsedComment(tokens = tokens, quotedNos = quoted.toList())
}

private fun tokenize(
    html: String,
    opNo: Long,
    valid: Set<Long>?,
    quoted: MutableSet<Long>,
): List<CommentToken> {
    val tokens = ArrayList<CommentToken>()
    fun pushText(raw: String) {
        val decoded = decodeHtmlEntities(raw)
        if (decoded.isNotEmpty()) tokens.add(CommentToken.Text(decoded))
    }

    var i = 0
    while (i < html.length) {
        val lt = html.indexOf('<', i)
        if (lt == -1) {
            pushText(html.substring(i))
            break
        }
        if (lt > i) pushText(html.substring(i, lt))
        val gt = html.indexOf('>', lt)
        if (gt == -1) {
            pushText(html.substring(lt))
            break
        }

        val tag = html.substring(lt + 1, gt)
        val low = tag.lowercase(Locale.US)

        when {
            low.startsWith("br") -> {
                tokens.add(CommentToken.LineBreak)
                i = gt + 1
            }

            low.startsWith("a ") -> {
                val close = html.indexOf("</a>", gt + 1, ignoreCase = true)
                val inner = if (close == -1) "" else html.substring(gt + 1, close)
                val href = HREF_REGEX.find(tag)?.groupValues?.get(1).orEmpty()
                val same = SAME_THREAD_HREF.matchEntire(href)
                val cross = CROSS_BOARD_HREF.find(href)
                when {
                    same != null -> {
                        val postNo = same.groupValues[1].toLong()
                        quoted.add(postNo)
                        tokens.add(
                            CommentToken.Quotelink(
                                postNo = postNo,
                                isOp = postNo == opNo,
                                isDead = valid?.let { !it.contains(postNo) } ?: false,
                            ),
                        )
                    }

                    cross != null -> {
                        val crossBoard = cross.groupValues[1]
                        val crossThread = cross.groupValues[2].toLong()
                        val postNo = cross.groupValues[3].takeIf { it.isNotEmpty() }?.toLong() ?: crossThread
                        tokens.add(
                            CommentToken.Quotelink(
                                postNo = postNo,
                                crossBoard = crossBoard,
                                crossThread = crossThread,
                                isOp = false,
                                isDead = false,
                            ),
                        )
                    }

                    else -> {
                        pushText(inner.replace(TAG_REGEX, ""))
                    }
                }
                i = if (close == -1) gt + 1 else close + 4
            }

            low.startsWith("span") -> {
                val close = matchClose(html, "span", gt + 1)
                val inner = if (close == -1) "" else html.substring(gt + 1, close)
                val plain = decodeHtmlEntities(inner.replace(TAG_REGEX, ""))
                when {
                    DEADLINK_CLASS.containsMatchIn(tag) -> {
                        val match = DEADLINK_NO_REGEX.find(plain)
                        if (match != null) {
                            tokens.add(
                                CommentToken.Quotelink(
                                    postNo = match.groupValues[1].toLong(),
                                    isOp = false,
                                    isDead = true,
                                ),
                            )
                        } else if (plain.isNotEmpty()) {
                            tokens.add(CommentToken.Text(plain))
                        }
                    }

                    QUOTE_CLASS.containsMatchIn(tag) -> {
                        if (plain.isNotEmpty()) tokens.add(CommentToken.Greentext(plain))
                    }

                    else -> {
                        tokens.addAll(tokenize(inner, opNo, valid, quoted))
                    }
                }
                i = if (close == -1) gt + 1 else close + 7
            }

            low == "s" || low.startsWith("s ") -> {
                val close = html.indexOf("</s>", gt + 1, ignoreCase = true)
                val inner = if (close == -1) "" else html.substring(gt + 1, close)
                val children = tokenize(inner, opNo, valid, quoted)
                if (children.isNotEmpty()) tokens.add(CommentToken.Spoiler(children))
                i = if (close == -1) gt + 1 else close + 4
            }

            low.startsWith("pre") -> {
                val close = html.indexOf("</pre>", gt + 1, ignoreCase = true)
                val inner = if (close == -1) "" else html.substring(gt + 1, close)
                val text = stripHtmlToPlainText(inner)
                if (text.isNotEmpty()) tokens.add(CommentToken.Code(text))
                i = if (close == -1) gt + 1 else close + 6
            }

            else -> {
                i = gt + 1
            }
        }
    }
    return tokens
}

private fun matchClose(html: String, tag: String, from: Int): Int {
    val open = "<$tag"
    val close = "</$tag>"
    var depth = 1
    var pos = from
    while (pos < html.length) {
        val o = html.indexOf(open, pos, ignoreCase = true)
        val c = html.indexOf(close, pos, ignoreCase = true)
        if (c == -1) return -1
        if (o != -1 && o < c) {
            depth++
            pos = o + open.length
        } else {
            depth--
            if (depth == 0) return c
            pos = c + close.length
        }
    }
    return -1
}

private class MutableNode(
    val post: RawPost,
    val tokens: List<CommentToken>,
    val quotedNos: List<Long>,
    val isNew: Boolean,
) {
    var parentNo: Long? = null
    val backlinkNos = ArrayList<Long>()
    val children = ArrayList<MutableNode>()
}

fun buildThreadTree(
    posts: List<RawPost>,
    prevSeen: Set<Long>? = null,
): ThreadTree? {
    if (posts.isEmpty()) return null
    val opNo = posts.first().no
    val validNos = posts.mapTo(HashSet(posts.size)) { it.no }
    val mutableByNo = LinkedHashMap<Long, MutableNode>(posts.size)
    val uniqueIds = HashSet<String>()
    val mediaPosts = ArrayList<RawPost>()

    for (post in posts) {
        if (!post.id.isNullOrEmpty()) uniqueIds.add(post.id)
        if (post.hasMedia) mediaPosts.add(post)
        val parsed = parseCommentHtml(post.com, opNo, validNos)
        mutableByNo[post.no] = MutableNode(
            post = post,
            tokens = parsed.tokens,
            quotedNos = parsed.quotedNos,
            isNew = prevSeen != null && prevSeen.isNotEmpty() && !prevSeen.contains(post.no),
        )
    }

    val topLevelMutable = ArrayList<MutableNode>()
    for (idx in 1 until posts.size) {
        val node = mutableByNo[posts[idx].no] ?: continue
        for (q in node.quotedNos) {
            val target = mutableByNo[q]
            if (target != null && target.post.no != node.post.no) {
                target.backlinkNos.add(node.post.no)
            }
        }
        val parents = node.quotedNos.filter { q -> q != opNo && q < node.post.no && mutableByNo.containsKey(q) }
        if (parents.isNotEmpty()) {
            val parentNo = parents.max()
            node.parentNo = parentNo
            mutableByNo[parentNo]?.children?.add(node)
        } else {
            topLevelMutable.add(node)
        }
    }

    topLevelMutable.sortByDescending { it.post.no }

    val finalizedByNo = LinkedHashMap<Long, ThreadNode>(posts.size)
    fun finalize(node: MutableNode, depth: Int): ThreadNode {
        val sortedChildren = node.children.sortedBy { it.post.no }.map { finalize(it, depth + 1) }
        val descendantCount = sortedChildren.sumOf { 1 + it.descendantCount }
        val immutable = ThreadNode(
            post = node.post,
            tokens = node.tokens,
            parentNo = node.parentNo,
            quotedNos = node.quotedNos,
            backlinkNos = node.backlinkNos.toList(),
            children = sortedChildren,
            depth = depth,
            descendantCount = descendantCount,
            isNew = node.isNew,
        )
        finalizedByNo[immutable.post.no] = immutable
        return immutable
    }

    val opMutable = mutableByNo.getValue(opNo)
    val opNode = ThreadNode(
        post = opMutable.post,
        tokens = opMutable.tokens,
        parentNo = null,
        quotedNos = opMutable.quotedNos,
        backlinkNos = opMutable.backlinkNos.toList(),
        children = emptyList(),
        depth = 0,
        descendantCount = 0,
        isNew = opMutable.isNew,
    )
    finalizedByNo[opNo] = opNode

    val topLevelReplies = topLevelMutable.map { finalize(it, 0) }

    val orderedByNo = LinkedHashMap<Long, ThreadNode>(posts.size)
    for (post in posts) {
        finalizedByNo[post.no]?.let { orderedByNo[post.no] = it }
    }

    return ThreadTree(
        op = opNode,
        topLevelReplies = topLevelReplies,
        byNo = orderedByNo,
        mediaPosts = mediaPosts,
        totalReplies = maxOf(0, posts.size - 1),
        totalImages = mediaPosts.size,
        uniquePosters = uniqueIds.size,
    )
}

fun formatRelativeTime(unixSeconds: Long, nowMs: Long = System.currentTimeMillis()): String {
    val s = maxOf(0L, (nowMs / 1000L) - unixSeconds)
    if (s < 45L) return "just now"
    val m = s / 60L
    if (m < 60L) return "${m}m ago"
    val h = m / 60L
    return if (h < 24L) "${h}h ago" else "${h / 24L}d ago"
}

fun formatFileSize(bytes: Long?): String {
    if (bytes == null || bytes <= 0L) return ""
    if (bytes < 1024L) return "$bytes B"
    val kb = bytes.toDouble() / 1024.0
    return if (kb < 1024.0) {
        "${kb.roundToLong()} KB"
    } else {
        String.format(Locale.US, "%.1f MB", kb / 1024.0)
    }
}

fun isFilterActive(filter: ThreadFilterState): Boolean =
    filter.query.trim().isNotEmpty() || filter.mediaOnly || !filter.posterId.isNullOrEmpty()

fun nodeMatchesFilter(node: ThreadNode, filter: ThreadFilterState): Boolean {
    val post = node.post
    if (filter.mediaOnly && !post.hasMedia) return false
    if (!filter.posterId.isNullOrEmpty() && post.id != filter.posterId) return false
    val q = filter.query.trim().lowercase(Locale.US)
    if (q.isEmpty()) return true

    if (post.no.toString().contains(q)) return true
    if (post.sub != null && decodeHtmlEntities(post.sub).lowercase(Locale.US).contains(q)) return true
    if (post.name != null && post.name.lowercase(Locale.US).contains(q)) return true
    if (post.trip != null && post.trip.lowercase(Locale.US).contains(q)) return true
    if (post.id != null && post.id.lowercase(Locale.US).contains(q)) return true
    if (post.filename != null && "${post.filename}${post.ext.orEmpty()}".lowercase(Locale.US).contains(q)) return true
    if (post.com != null && stripHtmlToPlainText(post.com).lowercase(Locale.US).contains(q)) return true
    return false
}

fun collectAllReplies(tree: ThreadTree): List<ThreadNode> {
    val opNo = tree.op.post.no
    val replies = ArrayList<ThreadNode>(tree.totalReplies)
    for (node in tree.byNo.values) {
        if (node.post.no != opNo) replies.add(node)
    }
    return replies
}

fun sortFlatReplies(replies: List<ThreadNode>, sort: ThreadSort): List<ThreadNode> =
    when (sort) {
        ThreadSort.NEWEST -> replies.sortedByDescending { it.post.no }
        ThreadSort.CHRONOLOGICAL -> replies.sortedBy { it.post.no }
        ThreadSort.MOST_REPLIED -> replies.sortedWith(
            compareByDescending<ThreadNode> { it.backlinkNos.size }
                .thenByDescending { it.post.no },
        )
    }

fun sortTopLevelReplies(replies: List<ThreadNode>, sort: ThreadSort): List<ThreadNode> =
    when (sort) {
        ThreadSort.NEWEST -> replies.sortedByDescending { it.post.no }
        ThreadSort.CHRONOLOGICAL -> replies.sortedBy { it.post.no }
        ThreadSort.MOST_REPLIED -> replies.sortedWith(
            compareByDescending<ThreadNode> { it.descendantCount }
                .thenByDescending { it.post.no },
        )
    }

fun countPosterPosts(tree: ThreadTree, posterId: String): Int {
    var count = 0
    for (node in tree.byNo.values) {
        if (node.post.id == posterId) count++
    }
    return count
}

fun countMatchingNodes(tree: ThreadTree, filter: ThreadFilterState): Int {
    val opNo = tree.op.post.no
    var count = 0
    for (node in tree.byNo.values) {
        if (node.post.no != opNo && nodeMatchesFilter(node, filter)) count++
    }
    return count
}

fun filterAndSortCatalog(
    threads: List<RawPost>,
    query: String,
    sort: CatalogSort,
): List<RawPost> {
    val q = query.trim().lowercase(Locale.US)
    val filtered = if (q.isEmpty()) {
        threads
    } else {
        threads.filter { t ->
            (t.sub?.let { decodeHtmlEntities(it).lowercase(Locale.US) }?.contains(q) == true) ||
                stripHtmlToPlainText(t.com).lowercase(Locale.US).contains(q) ||
                t.no.toString().contains(q)
        }
    }
    return when (sort) {
        CatalogSort.BUMP -> filtered
        CatalogSort.REPLIES -> filtered.sortedByDescending { it.replies ?: 0 }
        CatalogSort.NEWEST -> filtered.sortedByDescending { it.time }
        CatalogSort.IMAGES -> filtered.sortedByDescending { it.images ?: 0 }
    }
}
