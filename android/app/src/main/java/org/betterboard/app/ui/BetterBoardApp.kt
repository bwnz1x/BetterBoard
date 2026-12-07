package org.betterboard.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import org.betterboard.app.data.model.AppDestination
import org.betterboard.app.ui.screens.BoardsDrawerContent
import org.betterboard.app.ui.screens.CatalogScreen
import org.betterboard.app.ui.screens.ThreadScreen

@Composable
fun BetterBoardApp(
    viewModel: BetterBoardViewModel,
    mediaOkHttpClient: OkHttpClient,
) {
    val uiState by viewModel.uiState.collectAsState()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    var mediaOverlayOpen by remember { mutableStateOf(false) }

    val boardTitles = remember(uiState.boards) {
        uiState.boards.associate { it.board to it.title }
    }

    BackHandler(enabled = uiState.history.canGoBack) {
        viewModel.navigateBack()
    }

    BackHandler(enabled = drawerState.isOpen) {
        scope.launch { drawerState.close() }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = !mediaOverlayOpen,
        drawerContent = {
            BoardsDrawerContent(
                boards = uiState.boards,
                boardsLoading = uiState.boardsLoading,
                boardsError = uiState.boardsError,
                pinnedBoards = uiState.pinnedBoards,
                savedThreads = uiState.savedThreads,
                activeDestination = uiState.destination,
                onSelectBoard = { board ->
                    scope.launch { drawerState.close() }
                    viewModel.openBoard(board)
                },
                onSelectThread = { board, threadId ->
                    scope.launch { drawerState.close() }
                    viewModel.openThread(board, threadId)
                },
                onTogglePinBoard = viewModel::togglePinBoard,
                onRemoveSavedThread = viewModel::removeSavedThread,
                onRetryBoards = viewModel::loadBoards,
            )
        },
    ) {
        when (val destination = uiState.destination) {
            is AppDestination.Catalog -> {
                CatalogScreen(
                    boardTitle = boardTitles[destination.board] ?: destination.board,
                    state = uiState.catalog,
                    viewMode = uiState.catalogViewMode,
                    sfwMode = uiState.sfwMode,
                    onOpenDrawer = { scope.launch { drawerState.open() } },
                    onSelectThread = { threadId -> viewModel.openThread(destination.board, threadId) },
                    onRefresh = { viewModel.loadCatalog(destination.board, force = true) },
                    onQueryChange = viewModel::updateCatalogQuery,
                    onSortChange = viewModel::updateCatalogSort,
                    onToggleViewMode = viewModel::toggleCatalogViewMode,
                    onToggleSfw = viewModel::toggleSfwMode,
                )
            }

            is AppDestination.Thread -> {
                val isSaved = remember(uiState.savedThreads, destination) {
                    uiState.savedThreads.any {
                        it.board == destination.board && it.threadId == destination.threadId
                    }
                }
                ThreadScreen(
                    state = uiState.thread,
                    layout = uiState.threadLayout,
                    sfwMode = uiState.sfwMode,
                    isSaved = isSaved,
                    mediaOkHttpClient = mediaOkHttpClient,
                    onBack = {
                        if (!viewModel.navigateBack()) {
                            viewModel.openBoard(destination.board)
                        }
                    },
                    onBackToCatalog = { viewModel.openBoard(destination.board) },
                    onRefresh = viewModel::refreshCurrentThread,
                    onToggleSave = viewModel::toggleSaveCurrentThread,
                    onChangeLayout = viewModel::setThreadLayout,
                    onToggleAutoRefresh = viewModel::toggleAutoRefresh,
                    onToggleSfw = viewModel::toggleSfwMode,
                    onMarkUnreadRead = viewModel::markUnreadRead,
                    onNavigateThread = viewModel::openThread,
                    onOverlayOpenChange = { mediaOverlayOpen = it },
                )
            }
        }
    }
}
