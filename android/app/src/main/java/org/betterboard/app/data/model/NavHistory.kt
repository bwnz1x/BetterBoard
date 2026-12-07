package org.betterboard.app.data.model

data class NavHistory(
    val entries: List<AppDestination>,
    val index: Int,
) {
    val current: AppDestination
        get() = entries[index]

    val canGoBack: Boolean
        get() = index > 0

    val canGoForward: Boolean
        get() = index < entries.lastIndex
}

private const val MAX_HISTORY_ENTRIES = 50

fun viewsEqual(a: AppDestination, b: AppDestination): Boolean = a == b

fun createHistory(initial: AppDestination): NavHistory =
    NavHistory(entries = listOf(initial), index = 0)

fun currentView(history: NavHistory): AppDestination = history.current

fun pushView(history: NavHistory, destination: AppDestination): NavHistory {
    if (viewsEqual(history.current, destination)) return history
    val nextEntries = history.entries.subList(0, history.index + 1) + destination
    return if (nextEntries.size > MAX_HISTORY_ENTRIES) {
        val trimmed = nextEntries.subList(nextEntries.size - MAX_HISTORY_ENTRIES, nextEntries.size)
        NavHistory(entries = trimmed, index = trimmed.lastIndex)
    } else {
        NavHistory(entries = nextEntries, index = nextEntries.lastIndex)
    }
}

fun canGoBack(history: NavHistory): Boolean = history.canGoBack

fun canGoForward(history: NavHistory): Boolean = history.canGoForward

fun goBack(history: NavHistory): NavHistory {
    if (!history.canGoBack) return history
    return history.copy(index = history.index - 1)
}

fun goForward(history: NavHistory): NavHistory {
    if (!history.canGoForward) return history
    return history.copy(index = history.index + 1)
}
