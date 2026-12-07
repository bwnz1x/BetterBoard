package org.betterboard.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.betterboard.app.data.model.CommentToken
import org.betterboard.app.ui.theme.BetterBoardColors
import org.betterboard.app.ui.theme.BetterBoardTypography

private sealed interface CommentBlock {
    data class Inline(val tokens: List<CommentToken>, val spoilerOffset: Int) : CommentBlock
    data class Code(val text: String) : CommentBlock
}

@Composable
fun CommentBody(
    postNo: Long,
    tokens: List<CommentToken>,
    modifier: Modifier = Modifier,
    onQuoteClick: ((Long) -> Unit)? = null,
    onCrossBoardClick: ((String, Long) -> Unit)? = null,
) {
    if (tokens.isEmpty()) return

    var revealedSpoilers by remember(postNo) { mutableStateOf(emptySet<Int>()) }

    val blocks = remember(tokens) { splitIntoBlocks(tokens) }

    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        for (block in blocks) {
            when (block) {
                is CommentBlock.Code -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(BetterBoardColors.BgSidebar)
                            .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(8.dp))
                            .horizontalScroll(rememberScrollState())
                            .padding(10.dp),
                    ) {
                        Text(
                            text = block.text,
                            style = BetterBoardTypography.MonoTabular.copy(
                                fontSize = 12.sp,
                                lineHeight = 18.sp,
                                color = BetterBoardColors.TextSecondary,
                            ),
                        )
                    }
                }

                is CommentBlock.Inline -> {
                    val annotated = buildInlineAnnotatedString(
                        tokens = block.tokens,
                        startingSpoilerIdx = block.spoilerOffset,
                        revealedSpoilers = revealedSpoilers,
                        onToggleSpoiler = { idx ->
                            revealedSpoilers = if (revealedSpoilers.contains(idx)) {
                                revealedSpoilers - idx
                            } else {
                                revealedSpoilers + idx
                            }
                        },
                        onQuoteClick = onQuoteClick,
                        onCrossBoardClick = onCrossBoardClick,
                    )
                    if (annotated.isNotEmpty()) {
                        Text(
                            text = annotated,
                            fontSize = 14.sp,
                            lineHeight = 21.sp,
                            color = BetterBoardColors.TextPrimary,
                        )
                    }
                }
            }
        }
    }
}

private fun splitIntoBlocks(tokens: List<CommentToken>): List<CommentBlock> {
    val result = ArrayList<CommentBlock>()
    val inlineBuffer = ArrayList<CommentToken>()
    var spoilerCount = 0
    var inlineSpoilerStart = 0

    fun flushInline() {
        if (inlineBuffer.isNotEmpty()) {
            var start = 0
            var end = inlineBuffer.size
            while (start < end && inlineBuffer[start] is CommentToken.LineBreak && result.isNotEmpty()) {
                start++
            }
            while (end > start && inlineBuffer[end - 1] is CommentToken.LineBreak) {
                end--
            }
            if (start < end) {
                result.add(CommentBlock.Inline(inlineBuffer.subList(start, end).toList(), inlineSpoilerStart))
            }
            inlineBuffer.clear()
        }
        inlineSpoilerStart = spoilerCount
    }

    fun countSpoilers(token: CommentToken): Int = when (token) {
        is CommentToken.Spoiler -> 1 + token.children.sumOf(::countSpoilers)
        else -> 0
    }

    for (token in tokens) {
        if (token is CommentToken.Code) {
            flushInline()
            result.add(CommentBlock.Code(token.text))
        } else {
            if (inlineBuffer.isEmpty()) inlineSpoilerStart = spoilerCount
            inlineBuffer.add(token)
            spoilerCount += countSpoilers(token)
        }
    }
    flushInline()
    return result
}

private fun buildInlineAnnotatedString(
    tokens: List<CommentToken>,
    startingSpoilerIdx: Int,
    revealedSpoilers: Set<Int>,
    onToggleSpoiler: (Int) -> Unit,
    onQuoteClick: ((Long) -> Unit)?,
    onCrossBoardClick: ((String, Long) -> Unit)?,
): AnnotatedString {
    var nextSpoilerIdx = startingSpoilerIdx

    return buildAnnotatedString {
        fun appendToken(token: CommentToken, hiddenBySpoiler: Boolean) {
            when (token) {
                CommentToken.LineBreak -> append("\n")

                is CommentToken.Text -> {
                    if (hiddenBySpoiler) {
                        pushStyle(SpanStyle(color = Color.Transparent, background = BetterBoardColors.SlateAnchor))
                        append(token.text)
                        pop()
                    } else {
                        append(token.text)
                    }
                }

                is CommentToken.Greentext -> {
                    val style = if (hiddenBySpoiler) {
                        SpanStyle(color = Color.Transparent, background = BetterBoardColors.SlateAnchor)
                    } else {
                        SpanStyle(color = BetterBoardColors.Greentext)
                    }
                    pushStyle(style)
                    append(token.text)
                    pop()
                }

                is CommentToken.Code -> {
                    val style = if (hiddenBySpoiler) {
                        SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            color = Color.Transparent,
                            background = BetterBoardColors.SlateAnchor,
                        )
                    } else {
                        SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.5.sp,
                            color = BetterBoardColors.TextSecondary,
                            background = BetterBoardColors.BgSidebar,
                        )
                    }
                    pushStyle(style)
                    append(token.text)
                    pop()
                }

                is CommentToken.Quotelink -> {
                    val label = when {
                        token.crossBoard != null && token.crossThread != null ->
                            ">>>/${token.crossBoard}/${token.postNo}"
                        token.isDead ->
                            ">>${token.postNo} (dead)"
                        token.isOp ->
                            ">>${token.postNo} (OP)"
                        else ->
                            ">>${token.postNo}"
                    }

                    if (hiddenBySpoiler) {
                        pushStyle(
                            SpanStyle(
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.5.sp,
                                color = Color.Transparent,
                                background = BetterBoardColors.SlateAnchor,
                            ),
                        )
                        append(label)
                        pop()
                    } else if (token.crossBoard != null && token.crossThread != null) {
                        val linkStyle = SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = BetterBoardColors.Accent,
                            background = BetterBoardColors.BgRaised,
                        )
                        if (onCrossBoardClick != null) {
                            val link = LinkAnnotation.Clickable(
                                tag = "cross:${token.crossBoard}:${token.crossThread}",
                                styles = TextLinkStyles(style = linkStyle),
                                linkInteractionListener = {
                                    onCrossBoardClick(token.crossBoard, token.crossThread)
                                },
                            )
                            pushLink(link)
                            append(" $label ")
                            pop()
                        } else {
                            pushStyle(linkStyle)
                            append(" $label ")
                            pop()
                        }
                    } else if (token.isDead) {
                        pushStyle(
                            SpanStyle(
                                fontFamily = FontFamily.Monospace,
                                fontSize = 12.5.sp,
                                color = BetterBoardColors.TextMuted,
                                textDecoration = TextDecoration.LineThrough,
                            ),
                        )
                        append(label)
                        pop()
                    } else {
                        val linkStyle = SpanStyle(
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = BetterBoardColors.Accent,
                            background = BetterBoardColors.BgRaised,
                        )
                        if (onQuoteClick != null) {
                            val link = LinkAnnotation.Clickable(
                                tag = "quote:${token.postNo}",
                                styles = TextLinkStyles(style = linkStyle),
                                linkInteractionListener = { onQuoteClick(token.postNo) },
                            )
                            pushLink(link)
                            append(" $label ")
                            pop()
                        } else {
                            pushStyle(linkStyle)
                            append(" $label ")
                            pop()
                        }
                    }
                }

                is CommentToken.Spoiler -> {
                    val idx = nextSpoilerIdx++
                    val revealed = revealedSpoilers.contains(idx)
                    val spoilerHidden = hiddenBySpoiler || !revealed
                    val baseStyle = if (spoilerHidden) {
                        SpanStyle(
                            color = Color.Transparent,
                            background = BetterBoardColors.SlateAnchor,
                        )
                    } else {
                        SpanStyle(
                            color = BetterBoardColors.TextPrimary,
                            background = BetterBoardColors.BgRaised,
                        )
                    }
                    val link = LinkAnnotation.Clickable(
                        tag = "spoiler:$idx",
                        styles = TextLinkStyles(style = baseStyle),
                        linkInteractionListener = { onToggleSpoiler(idx) },
                    )
                    pushLink(link)
                    append(" ")
                    for (child in token.children) {
                        appendToken(child, hiddenBySpoiler = spoilerHidden)
                    }
                    append(" ")
                    pop()
                }
            }
        }

        for (token in tokens) {
            appendToken(token, hiddenBySpoiler = false)
        }
    }
}
