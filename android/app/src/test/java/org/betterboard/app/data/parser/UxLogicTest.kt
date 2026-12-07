package org.betterboard.app.data.parser

import org.betterboard.app.data.model.AppDestination
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.model.ThreadFilterState
import org.betterboard.app.data.model.ThreadSort
import org.betterboard.app.data.model.canGoBack
import org.betterboard.app.data.model.canGoForward
import org.betterboard.app.data.model.createHistory
import org.betterboard.app.data.model.currentView
import org.betterboard.app.data.model.goBack
import org.betterboard.app.data.model.goForward
import org.betterboard.app.data.model.pushView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class UxLogicTest {

    @Test
    fun pushesDistinctViewsIgnoresDuplicatesAndNavigatesBackForward() {
        var h = createHistory(AppDestination.Catalog("g"))
        assertFalse(canGoBack(h))
        assertFalse(canGoForward(h))

        h = pushView(h, AppDestination.Catalog("g"))
        assertEquals(1, h.entries.size)

        h = pushView(h, AppDestination.Thread("g", 100L))
        h = pushView(h, AppDestination.Thread("v", 200L))
        assertEquals(3, h.entries.size)
        assertTrue(canGoBack(h))
        assertFalse(canGoForward(h))

        h = goBack(h)
        assertEquals(AppDestination.Thread("g", 100L), currentView(h))
        assertTrue(canGoForward(h))

        h = pushView(h, AppDestination.Catalog("a"))
        assertEquals(3, h.entries.size)
        assertFalse(canGoForward(h))
        assertEquals(AppDestination.Catalog("a"), currentView(h))

        h = goBack(h)
        h = goForward(h)
        assertEquals(AppDestination.Catalog("a"), currentView(h))
    }

    @Test
    fun capsHistoryAtFiftyEntries() {
        var h = createHistory(AppDestination.Catalog("g"))
        for (i in 1..60) {
            h = pushView(h, AppDestination.Thread("g", i.toLong()))
        }
        assertEquals(50, h.entries.size)
        assertEquals(49, h.index)
        assertEquals(AppDestination.Thread("g", 60L), currentView(h))
    }

    private val samplePosts = listOf(
        RawPost(no = 100L, time = 1000L, sub = "Linux desktop", com = "OP post", id = "AAA111"),
        RawPost(
            no = 101L,
            time = 1010L,
            com = """<a href="#p100">&gt;&gt;100</a> Arch btw""",
            id = "BBB222",
            tim = 12345L,
            filename = "rice",
            ext = ".png",
        ),
        RawPost(
            no = 102L,
            time = 1020L,
            com = """<a href="#p101">&gt;&gt;101</a> nice rice""",
            id = "AAA111",
        ),
        RawPost(
            no = 103L,
            time = 1030L,
            com = """<a href="#p101">&gt;&gt;101</a> video clip""",
            id = "CCC333",
            tim = 12346L,
            filename = "demo",
            ext = ".webm",
        ),
    )

    @Test
    fun filtersByTextMediaAndPosterId() {
        val tree = buildThreadTree(samplePosts)!!
        assertEquals(2, countPosterPosts(tree, "AAA111"))
        assertEquals(2, countMatchingNodes(tree, ThreadFilterState(query = "", mediaOnly = true, posterId = null)))
        assertEquals(2, countMatchingNodes(tree, ThreadFilterState(query = "rice", mediaOnly = false, posterId = null)))
        assertEquals(1, countMatchingNodes(tree, ThreadFilterState(query = "", mediaOnly = false, posterId = "AAA111")))
        assertTrue(
            nodeMatchesFilter(
                tree.byNo.getValue(103L),
                ThreadFilterState(query = "demo.webm", mediaOnly = true, posterId = null),
            ),
        )
    }

    @Test
    fun sortsFlatRepliesByNewestChronologicalAndMostReplied() {
        val tree = buildThreadTree(samplePosts)!!
        val all = collectAllReplies(tree)
        assertEquals(listOf(103L, 102L, 101L), sortFlatReplies(all, ThreadSort.NEWEST).map { it.post.no })
        assertEquals(listOf(101L, 102L, 103L), sortFlatReplies(all, ThreadSort.CHRONOLOGICAL).map { it.post.no })
        assertEquals(listOf(101L, 103L, 102L), sortFlatReplies(all, ThreadSort.MOST_REPLIED).map { it.post.no })
    }
}
