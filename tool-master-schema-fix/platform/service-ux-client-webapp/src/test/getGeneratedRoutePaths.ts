import { type FileRouteTypes, routeTree } from '@/src/init/router/routeTree.gen'

type GeneratedRoutePath = FileRouteTypes['fullPaths']

interface RouteTreeNode {
  fullPath?: string
  children?: RouteTreeNode[] | Record<string, RouteTreeNode>
}

function getChildRoutes(node: RouteTreeNode): RouteTreeNode[] {
  if (!node.children) {
    return []
  }

  return Array.isArray(node.children)
    ? node.children
    : Object.values(node.children)
}

export function getGeneratedRoutePaths(): GeneratedRoutePath[] {
  // Assertion required: the generated route tree's Route class typing does not
  // structurally match this minimal traversal shape, but every route node
  // exposes optional fullPath/children at runtime.
  const pendingNodes: RouteTreeNode[] = [routeTree as RouteTreeNode]
  const routePaths = new Set<GeneratedRoutePath>()

  while (pendingNodes.length > 0) {
    const currentNode = pendingNodes.pop()

    if (!currentNode) {
      continue
    }

    if (currentNode.fullPath?.startsWith('/')) {
      // Assertion required: fullPath is typed as plain string on the traversal
      // shape, but every path in the generated tree is by definition a member
      // of the generated fullPaths union.
      routePaths.add(currentNode.fullPath as GeneratedRoutePath)
    }

    pendingNodes.push(...getChildRoutes(currentNode))
  }

  return [...routePaths]
}
