/**
 * The Bandar Lampung window of the classic studio plates, traced in plate
 * pixels (1774 × 887). All four phase plates are pixel-aligned, so the frame,
 * the panes and the desk lamp in front of them share one geometry; only the
 * skyline (the photographed mountains differ per plate) is traced per plate.
 */
export type WindowPlate = "sunrise" | "day" | "dusk" | "night";

export const PLATE_WIDTH = 1774;
export const PLATE_HEIGHT = 887;

/** The rendered window region: left jamb, both panes, mullion, rail and sill. */
export const WINDOW_REGION = { x: 1200, y: 0, width: 574, height: 500 } as const;

/** Glass panes inside the frame (TL, TR, BR, BL); the plate crops the right pane. */
export const WINDOW_PANES = [
  [1274, 60.5, 1683, 20.5, 1683, 416.5, 1274, 410.5],
  [1743.5, 12, 1774, 9, 1774, 422, 1743.5, 421.5],
] as const;

/** The brass desk lamp standing in front of the glass (GrabCut on all four plates, majority vote). */
export const WINDOW_LAMP = [
  1425, 381, 1425, 386, 1434, 394, 1436, 394, 1446, 400, 1448, 400, 1461, 406, 1470, 408, 1475, 411,
  1482, 412, 1484, 414, 1488, 414, 1491, 416, 1496, 416, 1500, 418, 1505, 418, 1509, 420, 1516, 420,
  1520, 422, 1528, 422, 1529, 423, 1554, 423, 1559, 420, 1559, 414, 1553, 408, 1550, 407, 1547, 404,
  1548, 399, 1551, 396, 1552, 362, 1555, 361, 1555, 357, 1556, 356, 1567, 356, 1568, 355, 1571, 355,
  1576, 352, 1608, 381, 1632, 401, 1670, 436, 1686, 449, 1684, 450, 1684, 457, 1693, 459, 1697, 461,
  1703, 468, 1710, 468, 1714, 462, 1714, 456, 1716, 454, 1716, 450, 1714, 449, 1714, 444, 1712, 444,
  1708, 439, 1699, 433, 1698, 431, 1695, 430, 1659, 398, 1653, 394, 1626, 371, 1609, 354, 1609, 346,
  1607, 344, 1600, 344, 1598, 343, 1592, 336, 1575, 322, 1573, 318, 1567, 312, 1560, 310, 1557, 306,
  1557, 303, 1555, 301, 1553, 296, 1549, 276, 1545, 268, 1539, 263, 1538, 261, 1531, 261, 1526, 265,
  1525, 269, 1521, 272, 1521, 274, 1517, 280, 1510, 280, 1503, 285, 1502, 293, 1499, 298, 1497, 306,
  1494, 310, 1492, 316, 1488, 320, 1484, 320, 1481, 324, 1475, 325, 1472, 327, 1460, 331, 1444, 346,
  1444, 348, 1439, 355, 1435, 358, 1433, 361, 1431, 368, 1429, 371, 1429, 377,
] as const;

/** Round the one-pixel tracing steps without changing the metal silhouette. */
export function lampSilhouettePath(originX = 0, originY = 0, scale = 1): Path2D {
  const path = new Path2D();
  const count = WINDOW_LAMP.length / 2;
  const point = (index: number) => {
    const at = ((index + count) % count) * 2;
    return [WINDOW_LAMP[at] - originX, WINDOW_LAMP[at + 1] - originY];
  };
  for (let i = 0; i < count; i++) {
    const [x, y] = point(i);
    const [px, py] = point(i - 1);
    const [nx, ny] = point(i + 1);
    const before = Math.min(0.5, 1.2 / Math.hypot(px - x, py - y));
    const after = Math.min(0.5, 1.2 / Math.hypot(nx - x, ny - y));
    const ax = (x + (px - x) * before) * scale;
    const ay = (y + (py - y) * before) * scale;
    if (i === 0) path.moveTo(ax, ay);
    else path.lineTo(ax, ay);
    path.quadraticCurveTo(x * scale, y * scale, (x + (nx - x) * after) * scale, (y + (ny - y) * after) * scale);
  }
  path.closePath();
  return path;
}

/**
 * Top of the land (mountain ridge, or the farthest buildings) per plate, for
 * each pane, as x, y pairs. Clouds and lightning stay above it.
 */
export const WINDOW_SKYLINE: Record<WindowPlate, readonly (readonly number[])[]> = {
  sunrise: [
    [
      1274, 249, 1292, 249, 1300, 247, 1324, 246, 1329, 244, 1340, 245, 1367, 239, 1377, 242, 1394,
      242, 1397, 244, 1417, 246, 1432, 243, 1461, 232, 1470, 234, 1478, 231, 1495, 231, 1502, 228,
      1529, 232, 1535, 230, 1544, 231, 1569, 229, 1571, 227, 1581, 225, 1584, 227, 1591, 227, 1599,
      231, 1612, 231, 1617, 229, 1627, 229, 1637, 226, 1643, 222, 1652, 222, 1655, 224, 1683, 224,
    ],
    [1743, 230, 1774, 230],
  ],
  day: [
    [
      1274, 227, 1413, 219, 1416, 224, 1435, 225, 1452, 218, 1465, 220, 1478, 216, 1485, 216, 1509,
      207, 1521, 206, 1539, 201, 1549, 203, 1554, 200, 1559, 200, 1565, 203, 1589, 203, 1615, 210,
      1622, 209, 1628, 211, 1649, 209, 1654, 212, 1666, 212, 1674, 208, 1683, 209,
    ],
    [1743, 207, 1774, 206],
  ],
  dusk: [
    [
      1274, 245, 1318, 245, 1326, 243, 1348, 245, 1351, 243, 1359, 242, 1376, 244, 1384, 242, 1397,
      243, 1410, 238, 1425, 238, 1439, 235, 1451, 230, 1462, 229, 1473, 231, 1502, 225, 1520, 226,
      1532, 223, 1581, 223, 1606, 228, 1632, 224, 1639, 221, 1683, 224,
    ],
    [1743, 219, 1774, 222],
  ],
  night: [
    [
      1274, 242, 1310, 242, 1345, 237, 1353, 237, 1366, 231, 1380, 230, 1394, 226, 1417, 227, 1432,
      226, 1448, 220, 1466, 220, 1484, 217, 1507, 207, 1530, 204, 1539, 200, 1544, 200, 1547, 202,
      1552, 200, 1560, 200, 1566, 203, 1582, 202, 1600, 205, 1610, 209, 1649, 209, 1658, 213, 1671,
      212, 1673, 208, 1683, 209,
    ],
    [1743, 208, 1751, 208, 1754, 206, 1774, 206],
  ],
};

/** Mean ridge height per plate; distance (for fog and rain haze) is measured from it. */
export const WINDOW_HORIZON: Record<WindowPlate, number> = {
  sunrise: 235,
  day: 213,
  dusk: 232,
  night: 219,
};

/** The photographed sun (the moon at night): centre and disc radius in plate px. */
export const WINDOW_SUN: Record<WindowPlate, { x: number; y: number; r: number; moon: boolean }> = {
  sunrise: { x: 1610, y: 224, r: 7.5, moon: false },
  day: { x: 1633, y: 184, r: 6, moon: false },
  dusk: { x: 1610, y: 222, r: 7, moon: false },
  night: { x: 1636, y: 89, r: 11, moon: true },
};

/** The sky above both panes, where the clouds are rendered (plate px). */
export const WINDOW_SKY_BOX = { x: 1272, y: 6, width: 502, height: 254 } as const;

/** Height of the land at plate x; across the mullion it is interpolated between panes. */
export function skylineAt(plate: WindowPlate, x: number) {
  const ridges = WINDOW_SKYLINE[plate];
  const points: number[] = [];
  for (const ridge of ridges) points.push(...ridge);
  if (x <= points[0]) return points[1];
  for (let i = 2; i < points.length; i += 2) {
    if (x <= points[i]) {
      const x0 = points[i - 2];
      const t = points[i] > x0 ? (x - x0) / (points[i] - x0) : 0;
      return points[i - 1] + (points[i + 1] - points[i - 1]) * t;
    }
  }
  return points[points.length - 1];
}
