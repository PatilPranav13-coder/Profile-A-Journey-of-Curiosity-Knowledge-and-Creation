function assertFinitePoint(position) {
  return Number.isFinite(position?.x) && Number.isFinite(position?.z);
}

export function distanceToCellBounds(position, cellX, cellZ, cellSize) {
  if (!assertFinitePoint(position) || !Number.isFinite(cellSize) || cellSize <= 0) {
    throw new TypeError("A finite x/z position and a positive cell size are required.");
  }
  const minX = cellX * cellSize;
  const minZ = cellZ * cellSize;
  const nearestX = Math.max(minX, Math.min(position.x, minX + cellSize));
  const nearestZ = Math.max(minZ, Math.min(position.z, minZ + cellSize));
  return Math.hypot(position.x - nearestX, position.z - nearestZ);
}

export function getNearbyCells(position, radius, cellSize) {
  if (!assertFinitePoint(position) || !Number.isFinite(radius) || radius < 0 ||
      !Number.isFinite(cellSize) || cellSize <= 0) {
    throw new TypeError("A finite position, non-negative radius and positive cell size are required.");
  }

  const minCellX = Math.floor((position.x - radius) / cellSize);
  const maxCellX = Math.floor((position.x + radius) / cellSize);
  const minCellZ = Math.floor((position.z - radius) / cellSize);
  const maxCellZ = Math.floor((position.z + radius) / cellSize);
  const cells = [];

  for (let x = minCellX; x <= maxCellX; x += 1) {
    for (let z = minCellZ; z <= maxCellZ; z += 1) {
      const distance = distanceToCellBounds(position, x, z, cellSize);
      if (distance <= radius) cells.push({ x, z, distance });
    }
  }

  return cells;
}
