import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Calculator,
  FileDown,
  Filter,
  Layers,
  LogIn,
  LogOut,
  Ruler,
  Scissors,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { BAG_CATEGORIES, INITIAL_BAG_DESIGNS } from "./data/catalogData";
import {
  BagDesignItem,
  CuttingPatternPiece,
  MeasurementUnit,
} from "./types/bag";
import {
  calculateMaterials,
  classifyBagSize,
  formatDimension,
} from "./utils/manufacturing";
import { Bag3DViewer } from "./3d/Bag3DViewer";
import { exportBagManufacturingPdf } from "./utils/pdfExport";
import { isSupabaseConfigured, supabase } from "./services/supabaseClient";

type SortOption = "popular" | "newest" | "oldest" | "alpha";

export function App() {
  const [designs, setDesigns] = useState<BagDesignItem[]>(INITIAL_BAG_DESIGNS);
  const [selectedBagId, setSelectedBagId] = useState<string>(
    INITIAL_BAG_DESIGNS[0].id
  );
  const [unit, setUnit] = useState<MeasurementUnit>("in");

  // Search, Filter & Sort state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [sizeFilter, setSizeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("popular");

  // Material Calculator state
  const [batchQuantity, setBatchQuantity] = useState<number>(100);
  const [wastePercent, setWastePercent] = useState<number>(10);

  // Login & Auth state
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [loginEmail, setLoginEmail] = useState<string>("");
  const [loginPassword, setLoginPassword] = useState<string>("");
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Admin quick-add state (requires login)
  const [showAdminDrawer, setShowAdminDrawer] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>("");
  const [newCode, setNewCode] = useState<string>("BMX-NEW-004");
  const [newCategory, setNewCategory] = useState<string>("Handbags");
  const [newMaterial, setNewMaterial] = useState<string>("Full-Grain Leather");

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage(null);

    if (!loginEmail.trim() || !loginPassword.trim()) {
      setAuthMessage("Please enter both email and password.");
      return;
    }

    setAuthLoading(true);
    try {
      if (supabase && isSupabaseConfigured) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: loginEmail.trim(),
          password: loginPassword,
        });

        if (error) {
          setAuthMessage(error.message);
        } else {
          setUserEmail(data.user?.email ?? loginEmail.trim());
          setLoginPassword("");
          setShowLoginModal(false);
        }
      } else {
        setUserEmail(loginEmail.trim());
        setLoginPassword("");
        setShowLoginModal(false);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (supabase && isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUserEmail(null);
    setShowAdminDrawer(false);
  };

  const selectedBag = useMemo(() => {
    return designs.find((d) => d.id === selectedBagId) ?? designs[0];
  }, [designs, selectedBagId]);

  const filteredAndSortedDesigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = designs.filter((bag) => {
      const computedSize = classifyBagSize(
        bag.measurements.lengthIn,
        bag.measurements.heightIn
      );
      const matchesCategory =
        selectedCategory === "All" || bag.category === selectedCategory;
      const matchesTier = tierFilter === "all" || bag.tier === tierFilter;
      const matchesSize = sizeFilter === "all" || computedSize === sizeFilter;
      const matchesQuery =
        !q ||
        bag.name.toLowerCase().includes(q) ||
        bag.designCode.toLowerCase().includes(q) ||
        bag.primaryMaterial.toLowerCase().includes(q) ||
        bag.color.toLowerCase().includes(q) ||
        bag.category.toLowerCase().includes(q);

      return matchesCategory && matchesTier && matchesSize && matchesQuery;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "alpha") return a.name.localeCompare(b.name);
      if (sortBy === "newest") return b.createdAt.localeCompare(a.createdAt);
      if (sortBy === "oldest") return a.createdAt.localeCompare(b.createdAt);
      return b.popularityScore - a.popularityScore;
    });
  }, [designs, searchQuery, selectedCategory, tierFilter, sizeFilter, sortBy]);

  const materialCalc = useMemo(
    () =>
      calculateMaterials(selectedBag.materials, batchQuantity, wastePercent),
    [selectedBag.materials, batchQuantity, wastePercent]
  );

  const handleAddAdminDesign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail) {
      setShowLoginModal(true);
      return;
    }
    if (!newName.trim() || !newCode.trim()) return;

    const defaultPatterns: CuttingPatternPiece[] = [
      {
        id: `p-${Date.now()}-1`,
        name: "Main Body Panel",
        quantity: 2,
        shapeDescription: "Standard rectangular panel",
        lengthIn: 12.0,
        widthIn: 10.0,
        seamAllowanceIn: 0.375,
        material: newMaterial || "Specified Fabric",
        cuttingNotes: "Preliminary entry — confirm exact pattern before bulk cut.",
        isPreliminary: true,
      },
    ];

    const created: BagDesignItem = {
      id: `bag-${Date.now()}`,
      designCode: newCode.trim().toUpperCase(),
      name: newName.trim(),
      category: newCategory,
      tier: "standard",
      sizeClass: "medium",
      color: "Graphite",
      primaryMaterial: newMaterial.trim() || "Specified Material",
      popularityScore: 75,
      createdAt: new Date().toISOString().slice(0, 10),
      sourceAttribution: `BAGMATRIX (${userEmail})`,
      sourceUrl: "https://bagmatrix.local/admin",
      imageUrl: INITIAL_BAG_DESIGNS[0].imageUrl,
      originalImageUrl: INITIAL_BAG_DESIGNS[0].originalImageUrl,
      imageQualityStatus: "original_preserved",
      supportsTechnicalMode: true,
      measurements: {
        lengthIn: 12.0,
        widthIn: 5.0,
        heightIn: 10.0,
        depthIn: 5.0,
        handleLengthIn: 18.0,
        handleWidthIn: 1.0,
        strapLengthIn: 0,
        strapWidthIn: 0,
        zipperLengthIn: 11.5,
        pocketDimensionsText: "Pending verified spec",
        bottomDimensionsText: "12.0 x 5.0 in",
        liningDimensionsText: "Pending verified spec",
        seamAllowanceIn: 0.375,
        status: "estimated",
      },
      patternPieces: defaultPatterns,
      materials: {
        mainFabricName: newMaterial.trim() || "Main Fabric",
        fabricWidthIn: 58,
        fabricPerBagYards: 0.75,
        liningPerBagYards: 0.55,
        foamPerBagYards: 0.2,
        threadMetersPerBag: 15,
        zipperInchesPerBag: 12,
        webbingInchesPerBag: 36,
        bucklesPerBag: 0,
        metalAccessoriesPerBag: 0,
        otherComponentsNote: "Preliminary estimate",
        isEstimated: true,
      },
    };

    setDesigns((prev) => [created, ...prev]);
    setSelectedBagId(created.id);
    setNewName("");
    setShowAdminDrawer(false);
  };

  return (
    <div className="min-h-screen bg-[#0d0f13] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-[#141820]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="text-lg font-bold tracking-widest text-white">
                BAGMATRIX
              </span>
              <span className="hidden rounded border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-300 sm:inline">
                INDUSTRIAL DESIGN & MANUFACTURING
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Explore. Design. Measure. Manufacture.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Unit Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0d0f13] p-1 text-xs">
              <Ruler className="ml-1.5 h-3.5 w-3.5 text-amber-400" />
              {(["in", "cm", "mm"] as MeasurementUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`rounded px-2.5 py-1 font-semibold uppercase transition ${
                    unit === u
                      ? "bg-amber-400 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => exportBagManufacturingPdf(selectedBag, unit, materialCalc)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1c212c] px-3 py-1.5 text-xs font-medium text-white hover:border-amber-400"
            >
              <FileDown className="h-3.5 w-3.5 text-amber-400" />
              Export A4 PDF
            </button>

            {userEmail ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowAdminDrawer((prev) => !prev)}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {showAdminDrawer ? "Close Form" : "Add Design"}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={userEmail}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-red-400"
                >
                  <LogOut className="h-3.5 w-3.5 text-red-400" />
                  Logout
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMessage(null);
                  setShowLoginModal(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-700 bg-[#151922] p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">BAGMATRIX Login</h2>
                <p className="text-xs text-slate-400">
                  Sign in to access design management & workspace features.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              {authMessage && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  {authMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-amber-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {authLoading ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        {/* Logged-in Design Creation Form */}
        {userEmail && showAdminDrawer && (
          <form
            onSubmit={handleAddAdminDesign}
            className="grid gap-3 rounded-xl border border-amber-400/40 bg-[#151922] p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Bag Design Name *"
              className="rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Design ID *"
              className="rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-2 text-xs text-white"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-2 text-xs text-white"
            >
              {BAG_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newMaterial}
              onChange={(e) => setNewMaterial(e.target.value)}
              placeholder="Primary Material"
              className="rounded-lg border border-slate-700 bg-[#0d0f13] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Save Design
            </button>
          </form>
        )}

        {/* Search, Category, Filter & Sort Bar */}
        <section className="space-y-3 rounded-xl border border-slate-800 bg-[#141820] p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by bag name, ID, material, color, or category..."
                className="w-full rounded-lg border border-slate-700 bg-[#0d0f13] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0d0f13] px-2.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="w-full bg-transparent py-2 text-xs text-white focus:outline-none"
              >
                <option value="all" className="bg-[#0d0f13]">All Design Tiers</option>
                <option value="budget" className="bg-[#0d0f13]">Budget Designs</option>
                <option value="standard" className="bg-[#0d0f13]">Standard Designs</option>
                <option value="premium" className="bg-[#0d0f13]">Premium Designs</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={sizeFilter}
                onChange={(e) => setSizeFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0d0f13] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="all">All Sizes</option>
                <option value="small">Small Bags</option>
                <option value="medium">Medium Bags</option>
                <option value="large">Large Bags</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full rounded-lg border border-slate-700 bg-[#0d0f13] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="popular">Most Popular</option>
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="alpha">Alphabetical</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["All", ...BAG_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? "bg-amber-400 text-slate-950"
                    : "border border-slate-800 bg-[#0d0f13] text-slate-300 hover:border-slate-600"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Main Workspace Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Catalog Gallery */}
          <section className="space-y-3 lg:col-span-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Layers className="h-4 w-4 text-a
