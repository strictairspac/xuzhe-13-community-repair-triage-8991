type Edge = {next: number; reverse: number; capacity: number; cost: number}

export class FlowNetwork {
  private readonly graph: Edge[][] = []

  node(): number {
    return this.graph.push([]) - 1
  }

  connect(from: number, to: number, capacity: number, cost = 0): Edge {
    const forward = {next: to, reverse: this.graph[to].length, capacity, cost}
    const backward = {next: from, reverse: this.graph[from].length, capacity: 0, cost: -cost}
    this.graph[from].push(forward)
    this.graph[to].push(backward)
    return forward
  }

  maximize(source: number, sink: number): void {
    while (true) {
      const distances = this.graph.map(() => Infinity)
      const parent: ({node: number; edge: Edge} | undefined)[] = this.graph.map(() => undefined)
      distances[source] = 0
      for (let pass = 1; pass < this.graph.length; pass += 1) {
        let changed = false
        for (const [node, edges] of this.graph.entries()) {
          for (const edge of edges) {
            const cost = distances[node] + edge.cost
            if (edge.capacity <= 0 || cost >= distances[edge.next]) continue
            distances[edge.next] = cost
            parent[edge.next] = {node, edge}
            changed = true
          }
        }
        if (!changed) break
      }
      if (!parent[sink]) return
      let current = sink
      while (current !== source) {
        const step = parent[current]!
        step.edge.capacity -= 1
        this.graph[current][step.edge.reverse].capacity += 1
        current = step.node
      }
    }
  }
}
