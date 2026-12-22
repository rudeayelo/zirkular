package com.uesteibar.zirkular.ui.icons

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.uesteibar.zirkular.R
import com.uesteibar.zirkular.ui.theme.Zk

/** The Zirkular mark, flat (res/drawable/ic_mark.xml, Figma node 4:24), in one colour. For sizes above 16 dp. */
@Composable
fun ZkMark(modifier: Modifier = Modifier, size: Dp = 24.dp, color: Color = Zk.colors.t1) {
    Image(
        painter = painterResource(R.drawable.ic_mark),
        contentDescription = null,
        modifier = modifier.size(size),
        colorFilter = ColorFilter.tint(color),
    )
}
