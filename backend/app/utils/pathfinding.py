import math
import heapq
from typing import List, Tuple, Dict, Any, Optional

class CityGridRouter:
    """
    Simulated grid-based routing engine.
    Maps real latitude/longitude coordinates to a 15x15 node graph,
    calculates paths avoiding blocked zones, and returns coordinate arrays.
    """
    def __init__(self, center_lat: float, center_lng: float, grid_size: int = 15):
        self.center_lat = center_lat
        self.center_lng = center_lng
        self.grid_size = grid_size
        self.lat_step = 0.005  # approx 550m
        self.lng_step = 0.006  # approx 550m

    def _coord_to_grid(self, lat: float, lng: float) -> Tuple[int, int]:
        """Maps lat/lng to nearest (x, y) grid node."""
        y = round((lat - self.center_lat) / self.lat_step) + (self.grid_size // 2)
        x = round((lng - self.center_lng) / self.lng_step) + (self.grid_size // 2)
        
        # Clamp to grid boundaries
        x = max(0, min(self.grid_size - 1, x))
        y = max(0, min(self.grid_size - 1, y))
        return x, y

    def _grid_to_coord(self, x: int, y: int) -> Tuple[float, float]:
        """Maps (x, y) grid node back to lat/lng."""
        lat = self.center_lat + (y - (self.grid_size // 2)) * self.lat_step
        lng = self.center_lng + (x - (self.grid_size // 2)) * self.lng_step
        return lat, lng

    def _get_distance(self, p1: Tuple[int, int], p2: Tuple[int, int]) -> float:
        """Euclidean distance between grid cells."""
        return math.sqrt((p1[0] - p2[0])**2 + (p1[1] - p2[1])**2)

    def find_path(
        self, 
        start_coord: Tuple[float, float], 
        end_coord: Tuple[float, float], 
        blocked_coords: List[Tuple[float, float]],
        algorithm: str = "A*"
    ) -> Tuple[List[Tuple[float, float]], float]:
        """
        Computes shortest path using Dijkstra or A* on the grid graph.
        Avoids nodes close to blocked coordinate positions.
        """
        start_node = self._coord_to_grid(*start_coord)
        end_node = self._coord_to_grid(*end_coord)
        
        # Map blocked coords to grid cells
        blocked_cells = set()
        for b_lat, b_lng in blocked_coords:
            blocked_cells.add(self._coord_to_grid(b_lat, b_lng))

        # Graph Search Configuration
        # Adjacency moves: up, down, left, right, diagonals
        moves = [
            (0, 1, 1.0), (0, -1, 1.0), (1, 0, 1.0), (-1, 0, 1.0),
            (1, 1, 1.414), (-1, -1, 1.414), (1, -1, 1.414), (-1, 1, 1.414)
        ]

        # Priority Queue storage: (f_score, current_node) for A*, (dist, current_node) for Dijkstra
        pq = []
        if algorithm == "A*":
            heapq.heappush(pq, (self._get_distance(start_node, end_node), 0.0, start_node))
        else:  # Dijkstra
            heapq.heappush(pq, (0.0, start_node))

        g_score = {start_node: 0.0}
        came_from = {}
        visited = set()

        path_found = False
        while pq:
            if algorithm == "A*":
                _, current_g, current = heapq.heappop(pq)
            else:
                current_g, current = heapq.heappop(pq)

            if current == end_node:
                path_found = True
                break

            if current in visited:
                continue
            visited.add(current)

            for dx, dy, move_cost in moves:
                neighbor = (current[0] + dx, current[1] + dy)
                
                # Check grid boundaries
                if not (0 <= neighbor[0] < self.grid_size and 0 <= neighbor[1] < self.grid_size):
                    continue
                
                # Check if cell is blocked (road closure)
                if neighbor in blocked_cells and neighbor != end_node:
                    continue

                tentative_g = current_g + move_cost
                if neighbor not in g_score or tentative_g < g_score[neighbor]:
                    g_score[neighbor] = tentative_g
                    came_from[neighbor] = current
                    
                    if algorithm == "A*":
                        h = self._get_distance(neighbor, end_node)
                        f = tentative_g + h
                        heapq.heappush(pq, (f, tentative_g, neighbor))
                    else:  # Dijkstra
                        heapq.heappush(pq, (tentative_g, neighbor))

        # Reconstruct path coordinates
        coords_path = []
        if path_found or end_node in g_score:
            curr = end_node
            # If pathing failed but g_score contains end_node (via loose routing)
            # or if path was explicitly found
            grid_path = []
            while curr in came_from:
                grid_path.append(curr)
                curr = came_from[curr]
            grid_path.append(start_node)
            grid_path.reverse()
            
            # Map grid cells to lat/lng coordinates
            # Replace start and end nodes with exact input coordinates for accuracy
            coords_path = [start_coord]
            for node in grid_path[1:-1]:
                coords_path.append(self._grid_to_coord(*node))
            coords_path.append(end_coord)
            
            cost = g_score.get(end_node, self._get_distance(start_node, end_node))
        else:
            # Fallback direct path if no path could be solved
            coords_path = [start_coord, end_coord]
            cost = self._get_distance(start_node, end_node)

        # Distance index converted to simulated travel time (in minutes)
        # Cost factor: 1.0 cost unit corresponds to approx 1.5 min at 40km/h
        travel_time_mins = max(1.0, cost * 1.5)
        return coords_path, travel_time_mins
