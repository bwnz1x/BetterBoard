package org.betterboard.app.data.parser

import org.betterboard.app.data.api.validateBoardCode
import org.betterboard.app.data.model.CatalogSort
import org.betterboard.app.data.model.CommentToken
import org.betterboard.app.data.model.RawPost
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test

class CommentParserTest {

    @Test
    fun parsesQuotelinksGreentextSpoilersAndLineBreaks() {
        val html =
            """<a href="#p100" class="quotelink">&gt;&gt;100</a><br><span class="quote">&gt;be me</span><br>plain text <s>secret</s>"""
        val result = parseCommentHtml(html, 100L, setOf(100L, 101L))

        assertEquals(listOf(100L), result.quotedNos)
        assertEquals(
            listOf(
                CommentToken.Quotelink(postNo = 100L, isOp = true, isDead = false),
                CommentToken.LineBreak,
                CommentToken.Greentext(">be me"),
                CommentToken.LineBreak,
                CommentToken.Text("plain text "),
                CommentToken.Spoiler(listOf(CommentToken.Text("secret"))),
            ),
            result.tokens,
        )
    }

    @Test
    fun parsesCrossBoardQuotesDeadlinksCodeBlocksAndEntities() {
        val html =
            """<a href="/g/thread/555#p556" class="quotelink">&gt;&gt;&gt;/g/556</a><br>""" +
                """<span class="deadlink">&gt;&gt;999</span><br>""" +
                """<pre class="prettyprint">val x = a &amp;&amp; b<br>println(&quot;hi&quot;)</pre>""" +
                """Tom &amp; Jerry &#39;ok&#x21;"""
        val result = parseCommentHtml(html, 100L, setOf(100L))

        assertEquals(emptyList<Long>(), result.quotedNos)
        assertEquals(
            listOf(
                CommentToken.Quotelink(postNo = 556L, crossBoard = "g", crossThread = 555L, isOp = false, isDead = false),
                CommentToken.LineBreak,
                CommentToken.Quotelink(postNo = 999L, isOp = false, isDead = true),
                CommentToken.LineBreak,
                CommentToken.Code("val x = a && b\nprintln(\"hi\")"),
                CommentToken.Text("Tom & Jerry 'ok!"),
            ),
            result.tokens,
        )
    }

    @Test
    fun buildsThreadTreeWithOpAnchorSortOrdersAndMultiQuoteParenting() {
        val posts = listOf(
            RawPost(no = 100L, time = 1000L, sub = "Thread OP", com = "OP text"),
            RawPost(no = 101L, time = 1010L, com = """<a href="#p100" class="quotelink">&gt;&gt;100</a> first top"""),
            RawPost(no = 102L, time = 1020L, com = "second top no quote"),
            RawPost(no = 103L, time = 1030L, com = """<a href="#p101" class="quotelink">&gt;&gt;101</a> child A of 101"""),
            RawPost(no = 104L, time = 1040L, com = """<a href="#p101" class="quotelink">&gt;&gt;101</a> child B of 101"""),
            RawPost(
                no = 105L,
                time = 1050L,
                com = """<a href="#p101" class="quotelink">&gt;&gt;101</a> <a href="#p103" class="quotelink">&gt;&gt;103</a> multi-quote attaches to 103""",
            ),
            RawPost(no = 106L, time = 1060L, com = "newest top level"),
        )

        val tree = buildThreadTree(posts)
        assertNotNull(tree)
        requireNotNull(tree)

        assertEquals(100L, tree.op.post.no)
        assertEquals(listOf(106L, 102L, 101L), tree.topLevelReplies.map { it.post.no })

        val node101 = tree.byNo.getValue(101L)
        assertEquals(listOf(103L, 104L), node101.children.map { it.post.no })
        assertEquals(3, node101.descendantCount)

        val node103 = tree.byNo.getValue(103L)
        assertEquals(listOf(105L), node103.children.map { it.post.no })
        assertEquals(1, node103.depth)
        assertEquals(2, tree.byNo.getValue(105L).depth)

        assertEquals(listOf(103L, 104L, 105L), node101.backlinkNos)
        assertEquals(listOf(101L), tree.op.backlinkNos)
    }

    @Test
    fun returnsNullForEmptyThreadAndMarksNewPosts() {
        assertNull(buildThreadTree(emptyList()))
        val posts = listOf(
            RawPost(no = 100L, time = 1000L, com = "op"),
            RawPost(no = 101L, time = 1010L, com = "old"),
            RawPost(no = 102L, time = 1020L, com = "new"),
        )
        val tree = buildThreadTree(posts, prevSeen = setOf(100L, 101L))!!
        assertEquals(false, tree.byNo.getValue(101L).isNew)
        assertEquals(true, tree.byNo.getValue(102L).isNew)
    }

    @Test
    fun formatsRelativeTimeAndFileSizes() {
        val nowMs = 1_700_000_000_000L
        val nowSec = nowMs / 1000L
        assertEquals("just now", formatRelativeTime(nowSec - 10L, nowMs))
        assertEquals("5m ago", formatRelativeTime(nowSec - 300L, nowMs))
        assertEquals("3h ago", formatRelativeTime(nowSec - 10_800L, nowMs))
        assertEquals("2d ago", formatRelativeTime(nowSec - 172_800L, nowMs))

        assertEquals("", formatFileSize(null))
        assertEquals("", formatFileSize(0L))
        assertEquals("512 B", formatFileSize(512L))
        assertEquals("2 KB", formatFileSize(2048L))
        assertEquals("1.5 MB", formatFileSize(1_572_864L))
    }

    @Test
    fun filtersAndSortsCatalogThreads() {
        val threads = listOf(
            RawPost(no = 10L, time = 1000L, sub = "Rust &amp; Kotlin", com = "systems", replies = 50, images = 5),
            RawPost(no = 20L, time = 3000L, sub = "Android", com = "compose ui", replies = 120, images = 20),
            RawPost(no = 30L, time = 2000L, sub = "Linux", com = "hyprland rice", replies = 10, images = 40),
        )

        assertEquals(listOf(20L, 10L, 30L), filterAndSortCatalog(threads, "", CatalogSort.REPLIES).map { it.no })
        assertEquals(listOf(20L, 30L, 10L), filterAndSortCatalog(threads, "", CatalogSort.NEWEST).map { it.no })
        assertEquals(listOf(30L, 20L, 10L), filterAndSortCatalog(threads, "", CatalogSort.IMAGES).map { it.no })
        assertEquals(listOf(10L), filterAndSortCatalog(threads, "rust & kotlin", CatalogSort.BUMP).map { it.no })
    }

    @Test
    fun validatesBoardCodesAtApiBoundary() {
        validateBoardCode("g")
        validateBoardCode("diy")
        validateBoardCode("3")
        assertThrows(IllegalArgumentException::class.java) { validateBoardCode("") }
        assertThrows(IllegalArgumentException::class.java) { validateBoardCode("../etc") }
        assertThrows(IllegalArgumentException::class.java) { validateBoardCode("waytoolongboardname") }
    }
}
