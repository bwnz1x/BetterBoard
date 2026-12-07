package org.betterboard.app.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import org.betterboard.app.data.api.ChanClient
import org.betterboard.app.data.model.AppDestination
import org.betterboard.app.data.model.BoardSummary
import org.betterboard.app.data.model.CatalogSort
import org.betterboard.app.data.model.CatalogViewMode
import org.betterboard.app.data.model.LoadState
import org.betterboard.app.data.model.NavHistory
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.model.SavedThread
import org.betterboard.app.data.model.ThreadLayout
import org.betterboard.app.data.model.ThreadTree
import org.betterboard.app.data.model.createHistory
import org.betterboard.app.data.model.goBack
import org.betterboard.app.data.model.goForward
import org.betterboard.app.data.model.pushView
import org.betterboard.app.data.parser.buildThreadTree
import org.betterboard.app.data.parser.decodeHtmlEntities
import org.betterboard.app.data.parser.stripHtmlToPlainText
import org.betterboard.app.data.storage.PreferencesStore

private const val AUTO_REFRESH_SECONDS = 30
private const val CATALOG_STALE_MS = 120_000L

data class CatalogCacheEntry(
    val threads: List<RawPost>,
    val query: String = "",
    val sort: CatalogSort = CatalogSort.BUMP,
    val fetchedAtMs: Long = 0L,
)

data class CatalogUiState(
    val board: String,
    val loadState: LoadState<List<RawPost>> = LoadState.Loading,
    val query: String = "",
    val sort: CatalogSort = CatalogSort.BUMP,
)

data class ThreadUiState(
    val board: String = "",
    val threadId: Long = 0L,
    val loadState: LoadState<ThreadTree> = LoadState.Loading,
    val archivedOrMissing: Boolean = false,
    val autoRefresh: Boolean = true,
    val secondsToRefresh: Int = AUTO_REFRESH_SECONDS,
    val unreadNos: Set<Long> = emptySet(),
)

data class BetterBoardUiState(
    val boards: List<BoardSummary> = emptyList(),
    val boardsLoading: Boolean = false,
    val boardsError: String? = null,
    val pinnedBoards: List<String> = emptyList(),
    val savedThreads: List<SavedThread> = emptyList(),
    val catalogViewMode: CatalogViewMode = CatalogViewMode.FEED,
    val threadLayout: ThreadLayout = ThreadLayout.THREADED,
    val sfwMode: Boolean = false,
    val history: NavHistory = createHistory(AppDestination.Catalog("g")),
    val catalog: CatalogUiState = CatalogUiState(board = "g"),
    val thread: ThreadUiState = ThreadUiState(),
) {
    val destination: AppDestination
        get() = history.current
}

class BetterBoardViewModel(
    private val chanClient: ChanClient,
    private val prefs: PreferencesStore,
) : ViewModel() {

    private val catalogCache = HashMap<String, CatalogCacheEntry>()
    private var seenThreadPostNos: Set<Long> = emptySet()
    private var catalogJob: Job? = null
    private var threadJob: Job? = null
    private var autoRefreshJob: Job? = null

    private val _uiState: MutableStateFlow<BetterBoardUiState>
    val uiState: StateFlow<BetterBoardUiState>

    init {
        val initialPinned = prefs.getPinnedBoards()
        val initialBoard = initialPinned.firstOrNull() ?: "g"
        val initialDestination = AppDestination.Catalog(initialBoard)
        _uiState = MutableStateFlow(
            BetterBoardUiState(
                pinnedBoards = initialPinned,
                savedThreads = prefs.getSavedThreads(),
                catalogViewMode = prefs.getCatalogViewMode(),
                threadLayout = prefs.getThreadLayout(),
                sfwMode = prefs.getSfwMode(),
                history = createHistory(initialDestination),
                catalog = CatalogUiState(board = initialBoard),
            ),
        )
        uiState = _uiState.asStateFlow()

        loadBoards()
        loadCatalog(initialBoard, force = false)
    }

    fun loadBoards() {
        if (_uiState.value.boardsLoading) return
        _uiState.update { it.copy(boardsLoading = true, boardsError = null) }
        viewModelScope.launch {
            try {
                val boards = chanClient.fetchBoards()
                _uiState.update { it.copy(boards = boards, boardsLoading = false, boardsError = null) }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        boardsLoading = false,
                        boardsError = e.message ?: "Failed to load boards",
                    )
                }
            }
        }
    }

    fun openBoard(board: String) {
        navigateTo(AppDestination.Catalog(board))
    }

    fun openThread(board: String, threadId: Long) {
        navigateTo(AppDestination.Thread(board, threadId))
    }

    fun navigateBack(): Boolean {
        val current = _uiState.value.history
        if (!current.canGoBack) return false
        val next = goBack(current)
        _uiState.update { it.copy(history = next) }
        onDestinationChanged(next.current)
        return true
    }

    fun navigateForward(): Boolean {
        val current = _uiState.value.history
        if (!current.canGoForward) return false
        val next = goForward(current)
        _uiState.update { it.copy(history = next) }
        onDestinationChanged(next.current)
        return true
    }

    private fun navigateTo(destination: AppDestination) {
        val prev = _uiState.value.history
        val next = pushView(prev, destination)
        if (next == prev) return
        _uiState.update { it.copy(history = next) }
        onDestinationChanged(destination)
    }

    private fun onDestinationChanged(destination: AppDestination) {
        when (destination) {
            is AppDestination.Catalog -> {
                stopAutoRefresh()
                loadCatalog(destination.board, force = false)
            }

            is AppDestination.Thread -> {
                seenThreadPostNos = emptySet()
                _uiState.update {
                    it.copy(
                        thread = ThreadUiState(
                            board = destination.board,
                            threadId = destination.threadId,
                            loadState = LoadState.Loading,
                            archivedOrMissing = false,
                            autoRefresh = it.thread.autoRefresh,
                            secondsToRefresh = AUTO_REFRESH_SECONDS,
                            unreadNos = emptySet(),
                        ),
                    )
                }
                loadThread(destination.board, destination.threadId, isRefresh = false)
                restartAutoRefreshLoop()
            }
        }
    }

    fun loadCatalog(board: String, force: Boolean) {
        catalogJob?.cancel()
        val cached = catalogCache[board]
        val now = System.currentTimeMillis()
        if (cached != null && !force && (now - cached.fetchedAtMs) < CATALOG_STALE_MS) {
            _uiState.update {
                it.copy(
                    catalog = CatalogUiState(
                        board = board,
                        loadState = LoadState.Content(cached.threads, isRefreshing = false),
                        query = cached.query,
                        sort = cached.sort,
                    ),
                )
            }
            return
        }

        val currentCatalog = _uiState.value.catalog
        val existingThreads = cached?.threads
            ?: if (currentCatalog.board == board && currentCatalog.loadState is LoadState.Content) {
                currentCatalog.loadState.data
            } else {
                null
            }
        val query = cached?.query ?: if (currentCatalog.board == board) currentCatalog.query else ""
        val sort = cached?.sort ?: if (currentCatalog.board == board) currentCatalog.sort else CatalogSort.BUMP

        _uiState.update {
            it.copy(
                catalog = CatalogUiState(
                    board = board,
                    loadState = if (existingThreads != null) {
                        LoadState.Content(existingThreads, isRefreshing = true)
                    } else {
                        LoadState.Loading
                    },
                    query = query,
                    sort = sort,
                ),
            )
        }

        catalogJob = viewModelScope.launch {
            try {
                val threads = chanClient.fetchCatalog(board)
                val prevEntry = catalogCache[board]
                catalogCache[board] = CatalogCacheEntry(
                    threads = threads,
                    query = prevEntry?.query ?: query,
                    sort = prevEntry?.sort ?: sort,
                    fetchedAtMs = System.currentTimeMillis(),
                )
                _uiState.update { state ->
                    if (state.catalog.board == board) {
                        state.copy(
                            catalog = state.catalog.copy(
                                loadState = LoadState.Content(threads, isRefreshing = false),
                            ),
                        )
                    } else {
                        state
                    }
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                val message = e.message ?: "Failed to load /$board/ catalog"
                _uiState.update { state ->
                    if (state.catalog.board == board) {
                        val fallbackState = if (existingThreads != null) {
                            LoadState.Content(existingThreads, isRefreshing = false)
                        } else {
                            LoadState.Error(message)
                        }
                        state.copy(catalog = state.catalog.copy(loadState = fallbackState))
                    } else {
                        state
                    }
                }
            }
        }
    }

    fun updateCatalogQuery(query: String) {
        val board = _uiState.value.catalog.board
        val existing = catalogCache[board]
        catalogCache[board] = (existing ?: CatalogCacheEntry(emptyList())).copy(query = query)
        _uiState.update { it.copy(catalog = it.catalog.copy(query = query)) }
    }

    fun updateCatalogSort(sort: CatalogSort) {
        val board = _uiState.value.catalog.board
        val existing = catalogCache[board]
        catalogCache[board] = (existing ?: CatalogCacheEntry(emptyList())).copy(sort = sort)
        _uiState.update { it.copy(catalog = it.catalog.copy(sort = sort)) }
    }

    fun refreshCurrentThread() {
        val dest = _uiState.value.destination
        if (dest is AppDestination.Thread) {
            _uiState.update { it.copy(thread = it.thread.copy(secondsToRefresh = AUTO_REFRESH_SECONDS)) }
            loadThread(dest.board, dest.threadId, isRefresh = true)
        }
    }

    private fun loadThread(board: String, threadId: Long, isRefresh: Boolean) {
        threadJob?.cancel()
        _uiState.update { state ->
            val currentLoad = state.thread.loadState
            val nextLoad = when {
                isRefresh && currentLoad is LoadState.Content -> currentLoad.copy(isRefreshing = true)
                !isRefresh -> LoadState.Loading
                else -> currentLoad
            }
            state.copy(thread = state.thread.copy(loadState = nextLoad))
        }

        threadJob = viewModelScope.launch {
            try {
                val result = chanClient.fetchThread(board, threadId)
                val dest = _uiState.value.destination
                if (dest !is AppDestination.Thread || dest.board != board || dest.threadId != threadId) {
                    return@launch
                }

                if (result.archivedOrMissing) {
                    stopAutoRefresh()
                    _uiState.update { state ->
                        val prevLoad = state.thread.loadState
                        val nextLoad = when (prevLoad) {
                            is LoadState.Content -> prevLoad.copy(isRefreshing = false)
                            else -> LoadState.Error("Thread /$board/$threadId is archived or missing (404)")
                        }
                        state.copy(
                            thread = state.thread.copy(
                                loadState = nextLoad,
                                archivedOrMissing = true,
                            ),
                        )
                    }
                    return@launch
                }

                val prevSeen = seenThreadPostNos
                val newlyArrived = if (isRefresh && prevSeen.isNotEmpty()) {
                    result.posts.mapNotNull { post -> if (!prevSeen.contains(post.no)) post.no else null }
                } else {
                    emptyList()
                }

                val tree = buildThreadTree(result.posts)
                seenThreadPostNos = result.posts.mapTo(HashSet(result.posts.size)) { it.no }

                _uiState.update { state ->
                    val nextUnread = if (newlyArrived.isNotEmpty()) {
                        state.thread.unreadNos + newlyArrived
                    } else {
                        state.thread.unreadNos
                    }
                    val nextLoad = if (tree != null) {
                        LoadState.Content(tree, isRefreshing = false)
                    } else {
                        LoadState.Error("Thread returned no posts")
                    }
                    state.copy(
                        thread = state.thread.copy(
                            loadState = nextLoad,
                            archivedOrMissing = false,
                            unreadNos = nextUnread,
                        ),
                    )
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                val dest = _uiState.value.destination
                if (dest !is AppDestination.Thread || dest.board != board || dest.threadId != threadId) {
                    return@launch
                }
                val message = e.message ?: "Failed to load thread"
                _uiState.update { state ->
                    val prevLoad = state.thread.loadState
                    val nextLoad = if (prevLoad is LoadState.Content) {
                        prevLoad.copy(isRefreshing = false)
                    } else {
                        LoadState.Error(message)
                    }
                    state.copy(thread = state.thread.copy(loadState = nextLoad))
                }
            }
        }
    }

    fun toggleAutoRefresh() {
        val next = !_uiState.value.thread.autoRefresh
        _uiState.update {
            it.copy(
                thread = it.thread.copy(
                    autoRefresh = next,
                    secondsToRefresh = AUTO_REFRESH_SECONDS,
                ),
            )
        }
        if (next) restartAutoRefreshLoop() else stopAutoRefresh()
    }

    fun markUnreadRead() {
        _uiState.update { it.copy(thread = it.thread.copy(unreadNos = emptySet())) }
    }

    private fun stopAutoRefresh() {
        autoRefreshJob?.cancel()
        autoRefreshJob = null
    }

    private fun restartAutoRefreshLoop() {
        stopAutoRefresh()
        autoRefreshJob = viewModelScope.launch {
            while (true) {
                delay(1_000L)
                val state = _uiState.value
                val dest = state.destination
                if (dest !is AppDestination.Thread || !state.thread.autoRefresh || state.thread.archivedOrMissing) {
                    return@launch
                }
                val nextSeconds = state.thread.secondsToRefresh - 1
                if (nextSeconds <= 0) {
                    _uiState.update { it.copy(thread = it.thread.copy(secondsToRefresh = AUTO_REFRESH_SECONDS)) }
                    loadThread(dest.board, dest.threadId, isRefresh = true)
                } else {
                    _uiState.update { it.copy(thread = it.thread.copy(secondsToRefresh = nextSeconds)) }
                }
            }
        }
    }

    fun setCatalogViewMode(mode: CatalogViewMode) {
        prefs.setCatalogViewMode(mode)
        _uiState.update { it.copy(catalogViewMode = mode) }
    }

    fun toggleCatalogViewMode() {
        val next = if (_uiState.value.catalogViewMode == CatalogViewMode.FEED) {
            CatalogViewMode.GRID
        } else {
            CatalogViewMode.FEED
        }
        setCatalogViewMode(next)
    }

    fun setThreadLayout(layout: ThreadLayout) {
        prefs.setThreadLayout(layout)
        _uiState.update { it.copy(threadLayout = layout) }
    }

    fun toggleSfwMode() {
        val next = !_uiState.value.sfwMode
        prefs.setSfwMode(next)
        _uiState.update { it.copy(sfwMode = next) }
    }

    fun togglePinBoard(board: String) {
        val current = _uiState.value.pinnedBoards
        val next = if (current.contains(board)) {
            current.filterNot { it == board }
        } else {
            current + board
        }
        prefs.setPinnedBoards(next)
        _uiState.update { it.copy(pinnedBoards = next) }
    }

    fun removeSavedThread(board: String, threadId: Long) {
        val next = _uiState.value.savedThreads.filterNot { it.board == board && it.threadId == threadId }
        prefs.setSavedThreads(next)
        _uiState.update { it.copy(savedThreads = next) }
    }

    fun toggleSaveCurrentThread() {
        val state = _uiState.value
        val dest = state.destination
        if (dest !is AppDestination.Thread) return
        val content = state.thread.loadState as? LoadState.Content ?: return
        val alreadySaved = state.savedThreads.any { it.board == dest.board && it.threadId == dest.threadId }
        if (alreadySaved) {
            removeSavedThread(dest.board, dest.threadId)
            return
        }
        val opPost = content.data.op.post
        val subject = opPost.sub?.takeIf { it.isNotBlank() }?.let(::decodeHtmlEntities)
            ?: stripHtmlToPlainText(opPost.com).take(48).takeIf { it.isNotBlank() }
            ?: "#${dest.threadId}"
        val saved = SavedThread(
            board = dest.board,
            threadId = dest.threadId,
            subject = subject,
            replies = content.data.totalReplies,
            savedAt = System.currentTimeMillis(),
        )
        val next = listOf(saved) + state.savedThreads
        prefs.setSavedThreads(next)
        _uiState.update { it.copy(savedThreads = next) }
    }

    class Factory(
        private val chanClient: ChanClient,
        private val prefs: PreferencesStore,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return BetterBoardViewModel(chanClient, prefs) as T
        }
    }
}
