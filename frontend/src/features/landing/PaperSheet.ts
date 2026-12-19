/*
 * WHAT THIS FILE IS FOR
 * The bibliographic facts drawn on the landing page's "wall of papers": for each of the five papers,
 * its real title, first authors, venue and the kind of figure its first pages are known for. Each
 * paper yields two sheets (a title page and a method page), so the wall never repeats too visibly.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   LandingPage -> PaperMarquee -> PaperSheet.all() -> <PaperSheetCard sheet />
 *   Static on purpose: the landing page must look complete even when the backend is offline.
 *
 * ON THE FRONTEND
 *   Small typeset "pages" (serif title, small-caps authors, abstract lines, a schematic figure)
 *   drifting in tilted columns behind the hero text.
 */
export type FigureKind = 'kv-blocks' | 'partition' | 'iteration' | 'graph' | 'hierarchy'
export type SheetPage = 'title' | 'method'

interface PaperFacts {
  slug: string
  shortName: string
  title: string
  authors: string
  venue: string
  figure: FigureKind
  method: string // heading of the "method" page, e.g. "4 PagedAttention"
  caption: string
}

const PAPERS: readonly PaperFacts[] = [
  {
    slug: 'paged-attention',
    shortName: 'PagedAttention',
    title: 'Efficient Memory Management for Large Language Model Serving with PagedAttention',
    authors: 'W. Kwon, Z. Li, S. Zhuang, Y. Sheng, L. Zheng, C. H. Yu, J. E. Gonzalez, H. Zhang, I. Stoica',
    venue: "SOSP '23",
    figure: 'kv-blocks',
    method: '4  Method: PagedAttention',
    caption: 'Logical KV blocks mapped to non-contiguous physical blocks through a block table.',
  },
  {
    slug: 'zero',
    shortName: 'ZeRO',
    title: 'ZeRO: Memory Optimizations Toward Training Trillion Parameter Models',
    authors: 'S. Rajbhandari, J. Rasley, O. Ruwase, Y. He',
    venue: "SC '20",
    figure: 'partition',
    method: '5  Deep Dive into ZeRO-DP',
    caption: 'Optimizer state, gradients and parameters partitioned across data-parallel ranks.',
  },
  {
    slug: 'orca',
    shortName: 'Orca',
    title: 'Orca: A Distributed Serving System for Transformer-Based Generative Models',
    authors: 'G.-I. Yu, J. S. Jeong, G.-W. Kim, S. Kim, B.-G. Chun',
    venue: "OSDI '22",
    figure: 'iteration',
    method: '3  Iteration-Level Scheduling',
    caption: 'Requests join and leave the batch at every iteration instead of per request.',
  },
  {
    slug: 'tvm',
    shortName: 'TVM',
    title: 'TVM: An Automated End-to-End Optimizing Compiler for Deep Learning',
    authors: 'T. Chen, T. Moreau, Z. Jiang, L. Zheng, E. Yan, M. Cowan, H. Shen, L. Wang, Y. Hu, L. Ceze, C. Guestrin, A. Krishnamurthy',
    venue: "OSDI '18",
    figure: 'graph',
    method: '3  Optimizing Computational Graphs',
    caption: 'Operator fusion groups element-wise operators into a single kernel.',
  },
  {
    slug: 'flexgen',
    shortName: 'FlexGen',
    title: 'FlexGen: High-Throughput Generative Inference of Large Language Models with a Single GPU',
    authors: 'Y. Sheng, L. Zheng, B. Yuan, Z. Li, M. Ryabinin, B. Chen, P. Liang, C. Ré, I. Stoica, C. Zhang',
    venue: "ICML '23",
    figure: 'hierarchy',
    method: '4  Offloading Strategy',
    caption: 'Weights, activations and KV cache placed across GPU, CPU and disk by a cost model.',
  },
]

/** One drawable page of one paper. Immutable; the full set is built once. */
export class PaperSheet {
  private static cached: readonly PaperSheet[] | undefined

  private constructor(
    private readonly facts: PaperFacts,
    readonly page: SheetPage,
  ) {}

  /** Every sheet, interleaved title/method so neighbouring cards differ. */
  static all(): readonly PaperSheet[] {
    PaperSheet.cached ??= [
      ...PAPERS.map((p) => new PaperSheet(p, 'title')),
      ...PAPERS.map((p) => new PaperSheet(p, 'method')),
    ]
    return PaperSheet.cached
  }

  /** The five papers in syllabus order (one title sheet each). */
  static papers(): readonly PaperSheet[] {
    return PaperSheet.all().filter((s) => s.page === 'title')
  }

  /** Deals the sheets into `count` columns, rotating the start so columns don't line up. */
  static columns(count: number, perColumn: number): PaperSheet[][] {
    const sheets = PaperSheet.all()
    return Array.from({ length: count }, (_, col) =>
      Array.from({ length: perColumn }, (_, row) => sheets[(col * 3 + row) % sheets.length] as PaperSheet),
    )
  }

  get key(): string {
    return `${this.facts.slug}-${this.page}`
  }
  get slug(): string {
    return this.facts.slug
  }
  get shortName(): string {
    return this.facts.shortName
  }
  get title(): string {
    return this.facts.title
  }
  get authors(): string {
    return this.facts.authors
  }
  get venue(): string {
    return this.facts.venue
  }
  get figure(): FigureKind {
    return this.facts.figure
  }
  get methodHeading(): string {
    return this.facts.method
  }
  get caption(): string {
    return this.facts.caption
  }
}
