import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useProductManager } from "../hooks/useProductManager.jsx";
import bulkorder1 from "../assets/bulkorder1.png";
import bulkorder2 from "../assets/bulkorder2.png";
import WhatsAppButton from "../components/whatsapp.jsx";
import HeroBanner from "../components/HeroBanner.jsx";
import { lazy, Suspense } from "react";
import { useCart } from "../context/CartContext";
import useDocumentMeta from "../hooks/useDocumentMeta.js";

const ProductSection = lazy(() =>
  import("../components/ProductSection.jsx")
);
import {
  sections, whatsNewItems, bestSellerItems, FestiveSeason,
  corporateGiftingProducts, customisationProducts, homeDecorProducts,
  mechanicalProducts, designConsultancyProducts, educationWorkshopsProducts,
} from "../assets/data.jsx";

const optimizeImage = (url, width = 900) => {
  if (!url) return url;

  // Local images don't need optimization
  if (url.startsWith('/products/')) return url;

  // Google Drive direct image optimization
  const match = url.match(/\/d\/([^/]+)/);
  if (match) {
    return `https://lh3.googleusercontent.com/d/${match[1]}=w${width}`;
  }

  return url;
};


const SectionSkeleton = () => (
  <div className="px-4 mb-20">
    <div className="h-6 w-40 bg-gray-200 rounded mb-6 animate-pulse"></div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="h-64 bg-gray-200 rounded-2xl animate-pulse" />
      ))}
    </div>
  </div>
);

// Lazy-render wrapper — only mounts children when scrolled into view
const LazySection = ({ children, fallback, rootMargin = "200px" }) => {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref}>
      {isVisible ? children : (fallback || <SectionSkeleton />)}
    </div>
  );
};


// Decode entities and remove tags safely
const stripHtml = (html = '') => {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body.textContent || '').trim();
  } catch {
    return String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }
};


// Loading Component for initial page load
const LoadingScreen = () => (
  <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex items-center justify-center">
    <div className="text-center">
      <div className="inline-block animate-spin rounded-full h-16 w-16 border-b-4 border-orange-500 mb-6"></div>
      <p className="text-gray-700 text-xl font-semibold">Loading products...</p>
      <p className="text-gray-500 text-sm mt-2">Please wait while we fetch the latest items</p>
    </div>
  </div>
);

// Search Loading Overlay - Glassmorphism style
const SearchLoadingOverlay = () => (
  <div className="fixed inset-0 bg-white bg-opacity-40 backdrop-blur-md z-40 flex items-center justify-center">
    <div className="bg-white bg-opacity-80 backdrop-blur-lg rounded-2xl p-8 shadow-2xl border border-white border-opacity-30">
      <div className="flex flex-col items-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-4 border-orange-500 mb-4"></div>
        <p className="text-gray-700 text-lg font-semibold">Searching products...</p>
      </div>
    </div>
  </div>
);

// Helper function to scroll to a ref with offset
const scrollToRef = (ref) => {
  if (ref.current) {
    const yOffset = -150;
    const y = ref.current.getBoundingClientRect().top + window.pageYOffset + yOffset;
    window.scrollTo({ top: y, behavior: "smooth" });
  }
};

const Products = () => {
  const navigate = useNavigate();

  // Use React Router's useLocation hook
  const location = useLocation();
  const { addToCart } = useCart();

  // ──────────── Page-level SEO ────────────
  useDocumentMeta({
    title: 'Products — Corporate Gifting & Custom Merchandise | Triovation',
    description: 'Browse premium corporate gifting products, custom merchandise, festive hampers, home décor, and more at Triovation. Bulk orders available.',
    keywords: 'corporate gifts, custom merchandise, festive gifts, home decor, bulk orders, Triovation, Mumbai',
    canonicalUrl: 'https://www.triovation.com/Products',
    ogImage: 'https://www.triovation.com/og-image.jpg',
  });


  // State — single object replaces 7 separate showAll* hooks
  const [showAllSections, setShowAllSections] = useState({
    festive: false,
    corporate: false,
    customisation: false,
    homeDecor: false,
    mechanical: false,
    design: false,
    education: false,
  });
  const toggleShowAll = useCallback((section, value) => {
    setShowAllSections(prev => ({ ...prev, [section]: value }));
  }, []);

  const [highlightedProduct, setHighlightedProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchSource, setSearchSource] = useState('search');

  const [sortBy, setSortBy] = useState('featured');
  const { products: sheetProducts, categoryTitles = {}, loading: productsLoading } = useProductManager();

  const getCategoryMeta = useCallback((key, fallbackTitle) => {
    if (!key) return { title: fallbackTitle, visible: true };
    const entry = categoryTitles[key.toString().trim().toLowerCase()];
    if (!entry) return { title: fallbackTitle, visible: true };
    return {
      title: entry.title || fallbackTitle,
      visible: entry.visible !== false,
    };
  }, [categoryTitles]);

  // Function to sort products locally
  const sortProductsLocally = (products, sortOption) => {
    const productsCopy = [...products];

    switch (sortOption) {
      case 'price-low-high':
        return productsCopy.sort((a, b) => {
          const priceA = parseFloat(a.price?.toString().replace(/[₹$€£¥,\s]/g, '') || '0');
          const priceB = parseFloat(b.price?.toString().replace(/[₹$€£¥,\s]/g, '') || '0');
          return priceA - priceB;
        });
      case 'price-high-low':
        return productsCopy.sort((a, b) => {
          const priceA = parseFloat(a.price?.toString().replace(/[₹$€£¥,\s]/g, '') || '0');
          const priceB = parseFloat(b.price?.toString().replace(/[₹$€£¥,\s]/g, '') || '0');
          return priceB - priceA;
        });
      case 'name':
        return productsCopy.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      case 'newest':
        return productsCopy.sort((a, b) => {
          const idA = parseInt(a.id) || 0;
          const idB = parseInt(b.id) || 0;
          return idB - idA;
        });
      default:
        return productsCopy;
    }
  };

  const [enhancedProducts, setEnhancedProducts] = useState({
    festive: FestiveSeason,
    corporate: corporateGiftingProducts,
    customisation: customisationProducts,
    homeDecor: homeDecorProducts,
    mechanical: mechanicalProducts,
    design: designConsultancyProducts,
    education: educationWorkshopsProducts
  });

  const handleAddToCart = (product) => {
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      category: product.category || "Products",
      quantity: 1,
    });
    window.dispatchEvent(new CustomEvent('cart-item-added', {
      detail: { name: product.name, image: product.image, price: product.price }
    }));
  };


  // Update enhanced products when sheet data loads or sorting changes
  useEffect(() => {
    if (sheetProducts && sheetProducts.length > 0) {
      const sheetProductsByCategory = sheetProducts.reduce((acc, product) => {
        const category = product.category?.toLowerCase() || '';
        if (category.includes('festive') || category.includes('festival')) {
          acc.festive = acc.festive || [];
          acc.festive.push(product);
        } else if (category.includes('corporate') || category.includes('business')) {
          acc.corporate = acc.corporate || [];
          acc.corporate.push(product);
        } else if (category.includes('custom') || category.includes('merchandising')) {
          acc.customisation = acc.customisation || [];
          acc.customisation.push(product);
        } else if (category.includes('home') || category.includes('decor')) {
          acc.homeDecor = acc.homeDecor || [];
          acc.homeDecor.push(product);
        } else if (category.includes('mechanical') || category.includes('engineering')) {
          acc.mechanical = acc.mechanical || [];
          acc.mechanical.push(product);
        } else if (category.includes('design') || category.includes('consultancy')) {
          acc.design = acc.design || [];
          acc.design.push(product);
        } else if (category.includes('education') || category.includes('workshop')) {
          acc.education = acc.education || [];
          acc.education.push(product);
        }
        return acc;
      }, {});

      setEnhancedProducts({
        festive: sortProductsLocally([...FestiveSeason, ...(sheetProductsByCategory.festive || [])], sortBy),
        corporate: sortProductsLocally([...corporateGiftingProducts, ...(sheetProductsByCategory.corporate || [])], sortBy),
        customisation: sortProductsLocally([...customisationProducts, ...(sheetProductsByCategory.customisation || [])], sortBy),
        homeDecor: sortProductsLocally([...homeDecorProducts, ...(sheetProductsByCategory.homeDecor || [])], sortBy),
        mechanical: sortProductsLocally([...mechanicalProducts, ...(sheetProductsByCategory.mechanical || [])], sortBy),
        design: sortProductsLocally([...designConsultancyProducts, ...(sheetProductsByCategory.design || [])], sortBy),
        education: sortProductsLocally([...educationWorkshopsProducts, ...(sheetProductsByCategory.education || [])], sortBy)
      });
    } else {
      setEnhancedProducts({
        festive: sortProductsLocally(FestiveSeason, sortBy),
        corporate: sortProductsLocally(corporateGiftingProducts, sortBy),
        customisation: sortProductsLocally(customisationProducts, sortBy),
        homeDecor: sortProductsLocally(homeDecorProducts, sortBy),
        mechanical: sortProductsLocally(mechanicalProducts, sortBy),
        design: sortProductsLocally(designConsultancyProducts, sortBy),
        education: sortProductsLocally(educationWorkshopsProducts, sortBy)
      });
    }
  }, [sheetProducts, sortBy]);

  const normalizeTitle = (str = "") =>
    str
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const singularize = (word) => {
    if (word.endsWith("ies")) return word.slice(0, -3) + "y";   // batteries → battery
    if (word.endsWith("es")) return word.slice(0, -2);         // boxes → box
    if (word.endsWith("s") && word.length > 3) return word.slice(0, -1); // planters → planter
    return word;
  };

  const strictTitleMatch = (title, search) => {
    const t = normalizeTitle(title);
    const q = normalizeTitle(search);

    if (!q) return false;

    const titleWords = t.split(" ").map(singularize);
    const queryWords = q.split(" ").map(singularize);

    return queryWords.every(qw =>
      titleWords.some(tw => tw.includes(qw) || qw.includes(tw))
    );
  };



  // Single memoized array of all products — used by search, type cards, category browse
  const allProducts = useMemo(() => {
    const combined = [
      ...enhancedProducts.festive,
      ...enhancedProducts.corporate,
      ...enhancedProducts.customisation,
      ...enhancedProducts.homeDecor,
      ...enhancedProducts.mechanical,
      ...enhancedProducts.design
    ];
    const seen = new Set();
    return combined.filter(p => {
      const key = p.id || p.name;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [enhancedProducts]);

  const performSearch = useCallback((query) => {
    if (!query || !query.trim()) {
      setSearchResults([]);
      setIsSearchActive(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);

    const results = allProducts.filter(product =>
      strictTitleMatch(product.name || "", query)
    );

    const finalResults =
      sortBy === "featured" ? results : sortProductsLocally(results, sortBy);

    setSearchResults(finalResults);
    setIsSearching(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [allProducts, sortBy]);


  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const search = params.get('search');
    const highlight = params.get('highlight');

    if (highlight) {
      setSearchQuery(highlight);
      setSearchSource('dropdown');
      setIsSearchActive(true);
      performSearch(highlight);
    } else if (search) {
      setSearchQuery(search);
      setSearchSource('search');
      setIsSearchActive(true);
      performSearch(search);
    } else {
      setSearchQuery('');
      setIsSearchActive(false);
      setSearchResults([]);
    }
  }, [location.search, performSearch]);

  const clearSearch = () => {
    setSearchQuery('');
    setIsSearchActive(false);
    setSearchResults([]);
    setIsSearching(false);
    sessionStorage.setItem("searchCleared", "true");
    navigate('/products', { replace: true });

    // Dispatch custom event to notify navbar
    window.dispatchEvent(new CustomEvent('clearSearch'));
  };

  const handleSortChange = (newSortBy) => {
    setSortBy(newSortBy);
    if (isSearchActive) {
      setSearchResults(prev => sortProductsLocally([...prev], newSortBy));
    }
  };

  // Handler for category banner clicks
  const handleCategoryClick = (searchQuery) => {
    setSearchQuery(searchQuery);
    setSearchSource('banner');
    setIsSearchActive(true);
    performSearch(searchQuery);
    navigate(`/products?search=${encodeURIComponent(searchQuery)}`);
  };

  // Refs
  const festiveRef = useRef(null);
  const corporateRef = useRef(null);
  const customisationRef = useRef(null);
  const homeDecorRef = useRef(null);
  const mechanicalRef = useRef(null);
  const designRef = useRef(null);
  const educationRef = useRef(null);
  const productTypeScrollRef = useRef(null);

  const scrollProductTypes = (direction) => {
    const container = productTypeScrollRef.current;
    if (!container) return;
    const cardWidth = container.querySelector('button')?.offsetWidth || 300;
    const scrollAmount = cardWidth + 32; // card width + gap
    container.scrollBy({ left: direction === 'right' ? scrollAmount : -scrollAmount, behavior: 'smooth' });
  };

  const findProductInSections = (productName) => {
    const sections = [
      { name: 'festive', products: enhancedProducts.festive },
      { name: 'corporate', products: enhancedProducts.corporate },
      { name: 'customisation', products: enhancedProducts.customisation },
      { name: 'homeDecor', products: enhancedProducts.homeDecor },
      { name: 'mechanical', products: enhancedProducts.mechanical },
      { name: 'design', products: enhancedProducts.design },
      { name: 'education', products: enhancedProducts.education }
    ];

    for (const section of sections) {
      const found = section.products.find(product =>
        product.name.toLowerCase().includes(productName.toLowerCase()) ||
        productName.toLowerCase().includes(product.name.toLowerCase())
      );
      if (found) {
        return { section: section.name, product: found };
      }
    }
    return null;
  };

  const expandRelevantSection = (sectionName) => {
    toggleShowAll(sectionName, true);
  };

  const getSectionRef = (sectionName) => {
    switch (sectionName) {
      case 'festive': return festiveRef;
      case 'corporate': return corporateRef;
      case 'customisation': return customisationRef;
      case 'homeDecor': return homeDecorRef;
      case 'mechanical': return mechanicalRef;
      case 'design': return designRef;
      case 'education': return educationRef;
      default: return null;
    }
  };

  const scrollToProduct = (productName) => {
    const productFound = findProductInSections(productName);
    if (productFound) {
      expandRelevantSection(productFound.section);
      setTimeout(() => {
        const sectionRef = getSectionRef(productFound.section);
        if (sectionRef) {
          scrollToRef(sectionRef);
        }
      }, 200);
    }
  };

  const shouldHighlight = (product) => {
    return highlightedProduct && (
      product.name.toLowerCase().includes(highlightedProduct.toLowerCase()) ||
      highlightedProduct.toLowerCase().includes(product.name.toLowerCase())
    );
  };

  // Check if category has products
  const hasFestiveProducts = enhancedProducts.festive && enhancedProducts.festive.length > 0;
  const hasCorporateProducts = enhancedProducts.corporate && enhancedProducts.corporate.length > 0;
  const hasCustomisationProducts = enhancedProducts.customisation && enhancedProducts.customisation.length > 0;
  const hasHomeDecorProducts = enhancedProducts.homeDecor && enhancedProducts.homeDecor.length > 0;
  const hasMechanicalProducts = enhancedProducts.mechanical && enhancedProducts.mechanical.length > 0;
  const hasDesignProducts = enhancedProducts.design && enhancedProducts.design.length > 0;
  const hasEducationProducts = enhancedProducts.education && enhancedProducts.education.length > 0;

  // ── Product Type Cards Data ──
  const productTypeCards = React.useMemo(() => {
    const types = [
      { name: "Acrylic Lamp", keyword: "acrylic lamp", image: "https://images.unsplash.com/photo-1475783006851-1d68dd683eff?q=80&w=600&auto=format&fit=crop" },
      { name: "Wooden Frame", keyword: "frame", image: "https://images.unsplash.com/photo-1513519245088-0e12902e35ca?q=80&w=600&auto=format&fit=crop" },
      { name: "Lithophane", keyword: "lithophane", image: null },
      { name: "Bags", keyword: "bag", image: "https://plus.unsplash.com/premium_photo-1683746792239-6ce8cdd3ac78?q=80&w=600&auto=format&fit=crop" },
      { name: "Bottles", keyword: "bottle", image: "https://images.unsplash.com/photo-1625708458528-802ec79b1ed8?q=80&w=600&auto=format&fit=crop" },
      { name: "Characters", keyword: "character", image: null },
      { name: "Cap", keyword: "cap", image: "https://images.unsplash.com/photo-1653704841996-c2ed854aedd8?q=80&w=600&auto=format&fit=crop" },
    ];

    // Count matching products for each type — uses memoized allProducts
    const baseCards = types.map(type => {
      const keyword = (type.keyword || type.name).toLowerCase().replace(/s$/, '');
      const matches = allProducts.filter(p =>
        (p.name || '').toLowerCase().includes(keyword) || strictTitleMatch(p.name || '', keyword)
      );
      let image = type.image;
      if ((!image || keyword.includes('frame') || keyword.includes('keychain') || keyword.includes('lithophane') || keyword.includes('character')) && matches.length > 0 && matches[0].image) {
        image = matches[0].image;
      }
      return { ...type, image, count: matches.length, searchKeyword: type.keyword || type.name };
    }).filter(type => type.count > 0 && type.image);

    // Also include any sheet products tagged with FestiveSeason that aren't already in baseCards
    if (sheetProducts && sheetProducts.length > 0) {
      const seenKeywords = new Set(baseCards.map(c => (c.searchKeyword || c.name).toLowerCase().replace(/s$/, '')));
      sheetProducts.forEach(p => {
        const cat = (p.category || '').toLowerCase();
        if (!(cat.includes('festive') || cat.includes('festival'))) return;
        if (!p.name || !p.image) return;
        const baseName = p.name.replace(/\s*\d+\s*$/i, '').replace(/\s*#\d+\s*$/i, '').trim();
        const key = baseName.toLowerCase().replace(/s$/, '');
        if (!key || seenKeywords.has(key)) return;
        seenKeywords.add(key);
        baseCards.push({
          name: baseName,
          keyword: baseName,
          image: p.image,
          count: 1,
          searchKeyword: baseName,
        });
      });
    }

    return baseCards;
  }, [allProducts, sheetProducts]);

  // ── Category Browse Sections Data ──
  const categoryBrowseData = React.useMemo(() => {
    // Find matching products for a keyword — uses memoized allProducts
    const findProducts = (keyword) => {
      const kw = keyword.toLowerCase().replace(/s$/, '');
      const matches = allProducts.filter(p =>
        (p.name || '').toLowerCase().includes(kw)
      );
      return {
        count: matches.length,
        image: matches.length > 0 ? matches[0].image : null,
      };
    };

    // Build a category item only if products exist
    const makeItem = (name, keyword, customImage) => {
      const { count, image } = findProducts(keyword || name);
      if (count === 0 || (!image && !customImage)) return null;
      return { name, image: customImage || image, count, searchKeyword: keyword || name };
    };

    // Link-based items are always shown (services, not products)
    const makeLinkItem = (name, link) => {
      // Try to find a product thumbnail that matches the name
      const { image } = findProducts(name);
      return { name, link, image: image || null };
    };

    const rawCategories = [
      {
        sheetKey: "corporateGiftingProducts",
        title: "Corporate Gifting",
        gradient: "from-amber-500 to-orange-600",
        items: [
          makeItem("Acrylic Lamps", "acrylic lamp"),
          makeItem("Lithophane", "lithophane"),
          makeItem("Bottle", "bottle", "https://images.unsplash.com/photo-1625708458528-802ec79b1ed8?q=80&w=600&auto=format&fit=crop"),
          makeItem("Trophy", "trophy"),
          makeItem("Keychain", "keychain"),
          makeItem("Planters", "planter"),
          makeItem("Notebooks", "book"),
          makeItem("Pop Sockets", "pop socket"),
        ],
      },
      {
        sheetKey: "customisationProducts",
        title: "Customisation & Merchandising",
        gradient: "from-pink-500 to-rose-600",
        items: [
          makeItem("Ceramic Cups", "ceramic cup"),
          makeItem("Keychains", "keychain"),
          makeItem("Lithophane", "lithophane"),
          makeItem("Bottle", "bottle", "https://images.unsplash.com/photo-1625708458528-802ec79b1ed8?q=80&w=600&auto=format&fit=crop"),
          makeItem("Characters", "character"),
          makeItem("Cap", "cap"),
          makeItem("Tote Bags", "tote bag"),
          makeItem("Phone Cover", "phone cover"),
          makeItem("Katana", "katana"),
          makeItem("Sword", "sword"),
        ],
      },
      {
        sheetKey: "homeDecorProducts",
        title: "Home & Decor",
        gradient: "from-emerald-500 to-teal-600",
        items: [
          makeItem("Characters", "character"),
          makeItem("Clocks", "clock"),
          makeItem("Mandala Boards", "mandala"),
          makeItem("Puzzle Frame", "puzzle frame"),
          makeItem("Gods Frame", "god frame"),
          makeItem("Charger Stand", "charger stand"),
        ],
      },
      {
        sheetKey: "designConsultancyProducts",
        title: "Design, Prototyping & Consultancy",
        gradient: "from-violet-500 to-purple-600",
        isLinkBased: true,
        items: [
          makeLinkItem("Design Consultancy", "/design-consultancy"),
          makeLinkItem("Branding", "/design-consultancy/brand-identity-design"),
          makeLinkItem("UI/UX", "/design-consultancy/website-uiux-design"),
          makeLinkItem("Zine", "/design-consultancy/book-magazine-zine-design"),
          makeItem("Notebook", "book"),
          makeLinkItem("Social Media Posts", "/design-consultancy/social-media-design"),
          makeLinkItem("Illustration", "/design-consultancy/digital-illustration-design"),
          makeLinkItem("Business Cards", "/design-consultancy/business-collateral-design"),
        ],
      },
    ];

    // Filter out null items and hide categories with no items or disabled visibility
    return rawCategories
      .map(cat => {
        const meta = getCategoryMeta(cat.sheetKey, cat.title);
        return {
          ...cat,
          title: meta.title,
          visible: meta.visible,
          items: cat.items.filter(item => item !== null && item.image !== null),
        };
      })
      .filter(cat => cat.visible && cat.items.length > 0);
  }, [allProducts, getCategoryMeta]);

  // ── Dynamic / Editable Categories from Google Sheets ──
  // Renders any custom category (e.g. customCategory or any new/renamed category in Sheet1)
  // without hiding products behind hardcoded keyword exclusions.
  const dynamicCategoryData = React.useMemo(() => {
    if (!sheetProducts || sheetProducts.length === 0) return [];

    const standardHandledCategory = (catStr) => {
      const c = catStr.toLowerCase();
      return (
        c.includes('festive') ||
        c.includes('festival') ||
        c.includes('corporate') ||
        c.includes('business') ||
        c.includes('customisation') ||
        c.includes('merchandising') ||
        c.includes('home') ||
        c.includes('decor') ||
        c.includes('design') ||
        c.includes('consultancy')
      );
    };

    const getBaseType = (name) => {
      return (name || '')
        .replace(/\s*\d+\s*$/i, '')
        .replace(/\s*#\d+\s*$/i, '')
        .replace(/\s*-\s*\d+\s*$/i, '')
        .replace(/\s*v\d+\s*$/i, '')
        .trim();
    };

    const categoryMap = {};
    sheetProducts.forEach(product => {
      const cat = (product.category || '').trim();
      if (!cat || !product.name) return;
      if (standardHandledCategory(cat)) return;

      const baseName = getBaseType(product.name) || product.name.trim();
      if (!categoryMap[cat]) categoryMap[cat] = {};
      const baseKey = baseName.toLowerCase();

      if (!categoryMap[cat][baseKey]) {
        categoryMap[cat][baseKey] = {
          name: baseName,
          productId: product.id,
          image: product.image || null,
          count: 0,
          searchKeyword: baseName,
        };
      }
      categoryMap[cat][baseKey].count++;
      if (!categoryMap[cat][baseKey].image && product.image) {
        categoryMap[cat][baseKey].image = product.image;
      }
    });

    return Object.entries(categoryMap)
      .map(([categoryKey, typeMap]) => {
        const meta = getCategoryMeta(categoryKey, categoryKey);
        return {
          key: categoryKey,
          title: meta.title,
          visible: meta.visible,
          items: Object.values(typeMap).filter(item => item.image),
        };
      })
      .filter(section => section.visible && section.items.length > 0);
  }, [sheetProducts, getCategoryMeta]);

  // Refs for category scroll containers
  const categoryScrollRefs = useRef({});

  // Show loading screen while products are loading
  if (productsLoading) {
    return <LoadingScreen />;
  }

  const displayedFestiveProducts = showAllSections.festive ? enhancedProducts.festive : enhancedProducts.festive.slice(0, 8);
  const displayedCorporateProducts = showAllSections.corporate ? enhancedProducts.corporate : enhancedProducts.corporate.slice(0, 8);
  const displayedCustomisationProducts = showAllSections.customisation ? enhancedProducts.customisation : enhancedProducts.customisation.slice(0, 8);
  const displayedHomeDecorProducts = showAllSections.homeDecor ? enhancedProducts.homeDecor : enhancedProducts.homeDecor.slice(0, 8);
  const displayedMechanicalProducts = showAllSections.mechanical ? enhancedProducts.mechanical : enhancedProducts.mechanical.slice(0, 8);
  const displayedDesignProducts = showAllSections.design ? enhancedProducts.design : enhancedProducts.design.slice(0, 8);
  const displayedEducationProducts = showAllSections.education ? enhancedProducts.education : enhancedProducts.education.slice(0, 8);


  return (
    <div className="overflow-x-hidden min-h-screen">
      <h1 className="sr-only">Products — Corporate Gifting & Custom Merchandise | Triovation</h1>
      {/* FULL WIDTH HERO BANNER */}
      {!isSearchActive && <HeroBanner />}

      {isSearching && <SearchLoadingOverlay />}

      <div className="w-full px-4 sm:px-6 lg:px-4 py-8">

        {/* Sort Controls (hidden for now) */}
        {false && (
          <div className="w-full px-2 py-4 lg:ml-6 2xl:ml-10">
            <div className="flex items-center gap-2 w-full">
              <span className="text-sm font-medium text-gray-700">Sort by:</span>
              <div className="relative flex-1 max-w-[160px]">
                <select
                  className="block w-full h-8 bg-white border border-gray-300 rounded px-2 pr-8 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  value={sortBy}
                  onChange={e => handleSortChange(e.target.value)}
                >
                  <option value="featured">Featured</option>
                  <option value="price-low-high">Price: Low to High</option>
                  <option value="price-high-low">Price: High to Low</option>
                  <option value="name">Alphabetical</option>
                  <option value="newest">Newest</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Search Results Section */}
        {isSearchActive && (
          <div className="w-full max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-800">
                Search Results for "{searchQuery}"
              </h2>
              <button
                onClick={clearSearch}
                className="flex items-center gap-2 text-orange-500 hover:text-orange-600 transition-colors"
              >
                <X size={20} />
                <span className="text-sm font-medium">Clear Search</span>
              </button>
            </div>

            {searchResults.length > 0 ? (
              <>
                <p className="text-gray-600 mb-6">Found {searchResults.length} product{searchResults.length !== 1 ? 's' : ''}</p>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 mb-20">
                  {searchResults.map((product) => (
                    <div
                      key={product.id}
                      className="w-full rounded-2xl overflow-hidden bg-white flex flex-col h-full"
                    >
                      <Link to={`/product/${product.id}`}>
                        <div className="relative aspect-square">
                          <img
                            src={optimizeImage(product.image, 600)}
                            alt={product.name}
                            loading="lazy"
                            fetchpriority="low"
                            decoding="async"
                            className="rounded-2xl w-full h-full object-cover transition duration-500 ease-out blur-sm"
                            onLoad={(e) => e.currentTarget.classList.remove("blur-sm")}
                          />

                          {product.savePercent && (
                            <div className="absolute top-2 right-2 bg-orange-500 text-white text-xs px-2 py-1 rounded">
                              Save {product.savePercent}
                            </div>
                          )}
                        </div>
                      </Link>


                      <div className="p-4 flex flex-col flex-grow text-center">
                        <Link to={`/product/${product.id}`}>
                          <h2 className="text-base sm:text-lg text-gray-700 font-semibold mb-2">
                            {product.name}
                          </h2>
                          <p className="text-gray-600 text-xs sm:text-sm lg:text-xs 2xl:text-sm mb-3 leading-relaxed flex-grow line-clamp-2">
                            {stripHtml(product.description) || `${product.name} - Perfect for your needs.`}
                          </p>
                          <p className="font-medium text-gray-800 mb-4 text-sm sm:text-base">
                            {product.originalPrice ? (
                              <>
                                <span className="line-through text-gray-500 mr-2">₹{product.originalPrice}</span>
                                from ₹{product.price}
                              </>
                            ) : (
                              `from ₹${product.price}`
                            )}
                          </p>
                        </Link>
                        <div className="w-full flex justify-center mt-auto">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleAddToCart(product);
                            }}
                            className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-2 rounded-md transition-colors"
                          >
                            Add to Cart
                          </button>

                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-12">
                {searchSource === 'dropdown' || searchSource === 'banner' ? (
                  <>
                    <div className="mb-4">
                    </div>
                    <p className="text-gray-700 text-xl font-semibold mb-2">Stay tuned for more products!</p>
                    <p className="text-gray-500 mb-6">
                      We're constantly adding new items. "{searchQuery}" will be available soon.
                    </p>
                    <button
                      onClick={clearSearch}
                      className="bg-orange-500 text-white px-6 py-2 rounded-md hover:bg-orange-600 transition-colors"
                    >
                      Browse All Products
                    </button>
                  </>
                ) : (
                  <>
                    <div className="mb-4">
                      <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <p className="text-gray-600 text-lg mb-4">No products found matching "{searchQuery}"</p>
                    <p className="text-gray-500 text-sm mb-6">Try adjusting your search terms or browse our categories</p>
                    <button
                      onClick={clearSearch}
                      className="bg-orange-500 text-white px-6 py-2 rounded-md hover:bg-orange-600 transition-colors"
                    >
                      Browse All Products
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* ═══════════════ SHOP BY PRODUCT TYPE ═══════════════ */}
        {!isSearchActive && sortBy === "featured" && getCategoryMeta('FestiveSeason', 'Festive Season').visible && (
          <section className="w-full max-w-10xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-800">
                {getCategoryMeta('FestiveSeason', 'Festive Season').title}
              </h2>
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={() => scrollProductTypes('left')}
                  className="w-10 h-10 rounded-full bg-gray-100 hover:bg-orange-100 text-gray-600 hover:text-orange-600 flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md"
                  aria-label="Scroll left"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  onClick={() => scrollProductTypes('right')}
                  className="w-10 h-10 rounded-full bg-gray-100 hover:bg-orange-100 text-gray-600 hover:text-orange-600 flex items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md"
                  aria-label="Scroll right"
                >
                  <ChevronRight size={22} />
                </button>
              </div>
            </div>
            <div className="relative">
              {/* Fade edge indicators */}
              <div className="hidden sm:block absolute left-0 top-0 bottom-4 w-12 bg-gradient-to-r from-white to-transparent z-10 pointer-events-none opacity-0" id="product-type-fade-left" />
              <div className="hidden sm:block absolute right-0 top-0 bottom-4 w-12 bg-gradient-to-l from-white to-transparent z-10 pointer-events-none" />
              <div
                ref={productTypeScrollRef}
                className="flex gap-3 sm:gap-6 lg:gap-8 overflow-x-auto pb-4 scroll-smooth"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {productTypeCards.map((type) => (
                  <button
                    key={type.name}
                    onClick={() => handleCategoryClick(type.searchKeyword || type.name)}
                    className="group flex-shrink-0 rounded-2xl overflow-hidden bg-white shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 flex flex-col"
                    style={{ width: 'calc((100% - 3 * 2rem) / 4)', minWidth: '220px' }}
                  >
                    <div className="relative overflow-hidden">
                      <img
                        src={type.image}
                        alt={type.name}
                        loading="lazy"
                        className="w-full h-35 sm:h-56 md:h-50 lg:h-50 xl:h-75 2xl:h-100 object-cover group-hover:scale-110 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

                    </div>
                    <div className="p-3 sm:p-4 text-center">
                      <p className="text-sm sm:text-base md:text-lg font-semibold text-gray-800 group-hover:text-orange-600 transition-colors truncate">
                        {type.name}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ═══════════════ DYNAMIC / EDITABLE CATEGORIES FROM SHEETS ═══════════════ */}
        {!isSearchActive && sortBy === "featured" && dynamicCategoryData.length > 0 && dynamicCategoryData.map((category) => (
          <LazySection key={`lazy-dyn-${category.key}`}>
            <section className="w-full max-w-10xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
              {/* Category Header - editable from Google Sheets */}
              <header className="flex items-center my-10">
                <div className="flex-grow border-t-2 border-gray-300" aria-hidden="true"></div>
                <h2 className="mx-4 text-gray-800 font-semibold lg:text-xl">
                  {category.title}
                </h2>
                <div className="flex-grow border-t-2 border-gray-300" aria-hidden="true"></div>
              </header>

              {/* Dynamic Category Grid */}
              <ul className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8" role="list">
                {category.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="w-full flex">
                    {item.count === 1 && item.productId ? (
                      <Link
                        to={`/product/${item.productId}`}
                        className="group w-full rounded-2xl overflow-hidden bg-white shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 flex flex-col h-full"
                      >
                        <div className="relative overflow-hidden w-full aspect-square">
                          <img
                            src={optimizeImage(item.image, 600)}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                        </div>
                        <div className="p-3 sm:p-4 text-center mt-auto">
                          <p className="text-sm sm:text-base md:text-lg font-semibold text-gray-800 group-hover:text-orange-600 transition-colors truncate">
                            {item.name}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <button
                        onClick={() => handleCategoryClick(item.searchKeyword || item.name)}
                        className="group w-full rounded-2xl overflow-hidden bg-white shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 flex flex-col h-full"
                      >
                        <div className="relative overflow-hidden w-full aspect-square">
                          <img
                            src={optimizeImage(item.image, 600)}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                        </div>
                        <div className="p-3 sm:p-4 text-center mt-auto">
                          <p className="text-sm sm:text-base md:text-lg font-semibold text-gray-800 group-hover:text-orange-600 transition-colors truncate">
                            {item.name}
                          </p>
                        </div>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </LazySection>
        ))}

        {/* ═══════════════ SHOP BY CATEGORY ═══════════════ */}
        {!isSearchActive && sortBy === "featured" && categoryBrowseData.map((category, catIdx) => {
          return (
          <LazySection key={`lazy-cat-${catIdx}`}>
            <section key={catIdx} className="w-full max-w-10xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
              {/* Category Header - same style as ProductSection */}
              <header className="flex items-center my-10">
                <div className="flex-grow border-t-2 border-gray-300" aria-hidden="true"></div>
                <h2 className="mx-4 text-gray-800 font-semibold lg:text-xl">
                  {category.title}
                </h2>
                <div className="flex-grow border-t-2 border-gray-300" aria-hidden="true"></div>
              </header>

              {/* Category Grid */}
              <ul className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8" role="list">
                {category.items.map((item, itemIdx) => {
                  // Link-based items navigate to a route
                  if (item.link) {
                    return (
                      <li key={itemIdx} className="w-full flex">
                        <Link
                          to={item.link}
                          className="group w-full rounded-2xl overflow-hidden bg-white shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 flex flex-col h-full"
                        >
                          <div className="relative overflow-hidden w-full aspect-square">
                            <img
                              src={item.image}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                          </div>
                          <div className="p-3 sm:p-4 text-center mt-auto">
                            <p className="text-sm sm:text-base md:text-lg font-semibold text-gray-800 group-hover:text-orange-600 transition-colors truncate">
                              {item.name}
                            </p>
                          </div>
                        </Link>
                      </li>
                    );
                  }

                  // Product-based items trigger search
                  return (
                    <li key={itemIdx} className="w-full flex">
                      <button
                        onClick={() => handleCategoryClick(item.searchKeyword || item.name)}
                        className="group w-full rounded-2xl overflow-hidden bg-white shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 flex flex-col h-full"
                      >
                        <div className="relative overflow-hidden w-full aspect-square">
                          <img
                            src={item.image}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

                        </div>
                        <div className="p-3 sm:p-4 text-center mt-auto">
                          <p className="text-sm sm:text-base md:text-lg font-semibold text-gray-800 group-hover:text-orange-600 transition-colors truncate">
                            {item.name}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </LazySection>
          );
        })}

        {/* ═══════════════ ALL PRODUCTS (SORTED) ═══════════════ */}
        {!isSearchActive && sortBy !== "featured" && (
          <div className="w-full max-w-10xl mx-auto px-4 sm:px-6 lg:px-8 mb-20">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-800">
                All Products ({sortBy === 'price-low-high' ? 'Price: Low to High' : sortBy === 'price-high-low' ? 'Price: High to Low' : sortBy === 'name' ? 'Alphabetical' : 'Newest'})
              </h2>
              <button
                onClick={() => setSortBy("featured")}
                className="flex items-center gap-2 text-orange-500 hover:text-orange-600 transition-colors"
              >
                <X size={20} />
                <span className="text-sm font-medium">Reset Sort</span>
              </button>
            </div>

            <p className="text-gray-600 mb-6">Showing {allProducts.length} product{allProducts.length !== 1 ? 's' : ''}</p>
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4 sm:gap-6 lg:gap-8 mb-20">
              {sortProductsLocally(allProducts, sortBy).map((product) => (
                <div
                  key={product.id}
                  className="w-full rounded-2xl overflow-hidden bg-white flex flex-col h-full shadow-sm hover:shadow-md transition-shadow"
                >
                  <Link to={`/product/${product.id}`}>
                    <div className="relative aspect-square">
                      <img
                        src={optimizeImage(product.image, 600)}
                        alt={product.name}
                        loading="lazy"
                        fetchpriority="low"
                        decoding="async"
                        className="rounded-2xl w-full h-full object-cover transition duration-500 ease-out blur-sm"
                        onLoad={(e) => e.currentTarget.classList.remove("blur-sm")}
                      />
                      {product.savePercent && (
                        <div className="absolute top-2 right-2 bg-orange-500 text-white text-xs px-2 py-1 rounded">
                          Save {product.savePercent}
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="p-4 flex flex-col flex-grow text-center">
                    <Link to={`/product/${product.id}`}>
                      <h2 className="text-base sm:text-lg text-gray-700 font-semibold mb-2">
                        {product.name}
                      </h2>
                      <p className="text-gray-600 text-xs sm:text-sm lg:text-xs 2xl:text-sm mb-3 leading-relaxed flex-grow line-clamp-2">
                        {stripHtml(product.description) || `${product.name} - Perfect for your needs.`}
                      </p>
                      <p className="font-medium text-gray-800 mb-4 text-sm sm:text-base">
                        {product.originalPrice ? (
                          <>
                            <span className="line-through text-gray-500 mr-2">₹{product.originalPrice}</span>
                            from ₹{product.price}
                          </>
                        ) : (
                          `from ₹${product.price}`
                        )}
                      </p>
                    </Link>
                    <div className="w-full flex justify-center mt-auto">
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleAddToCart(product);
                        }}
                        className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-2 rounded-md transition-colors"
                      >
                        Add to Cart
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Corporate Bulk Gifting Section */}
        <section className="mt-16 mb-20 container mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8 2xl:px-12 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-20 xl:gap-40 2xl:gap-40 items-center">
            {/* Left Column: Images */}
            <figure className="relative flex items-center justify-center w-full min-h-[300px] sm:min-h-[400px] lg:min-h-[500px] 2xl:min-h-[600px]" aria-label="Corporate gifting showcase">
              <div className="absolute 
                left-1/3 sm:left-[35%] md:left-[40%] lg:left-[45%] 
                top-1/2 -translate-y-1/2 
                w-[200px] h-[260px] 
                sm:w-[275px] sm:h-[350px]  
                md:w-[275px] md:h-[350px]
                lg:w-[335px] lg:h-[370px] 
                xl:w-[425px] xl:h-[500px]
                overflow-hidden shadow-lg rounded-t-full">
                <img
                  src={bulkorder1}
                  alt="Premium corporate gift boxes and bulk order packages"
                  className="w-full h-full object-cover"
                  width="425"
                  height="500"
                  loading="lazy"
                />
              </div>

              <div className="absolute
                left-[8%] md:left-[10%] lg:left-[12%]
                top-[55%] sm:top-[15%] md:top-[62.7%] lg:top-[57%] xl:top-[60.2%]
                top-1/2 -translate-y-1/2
                rounded-t-full overflow-hidden
                w-[180px] h-[230px]
                sm:w-[225px] sm:h-[250px]  
                md:w-[225px] md:h-[250px]
                lg:w-[275px] lg:h-[300px] 
                xl:w-[375px] xl:h-[400px]
                mx-auto">
                <img
                  src={bulkorder2}
                  alt="Customized corporate gifts and event giveaways collection"
                  className="w-full h-full object-cover"
                  width="375"
                  height="400"
                  loading="lazy"
                />
              </div>
            </figure>

            {/* Right Column */}
            <div className="mt-10 lg:mt-20 text-center lg:text-left px-2">
              <p className="text-sm sm:text-base lg:text-lg 2xl:text-xl text-gray-500 mb-4">
                Joining Kits, Event Giveaways & More
              </p>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl 2xl:text-5xl font-bold text-gray-700 mb-4">
                Corporate Bulk Gifting
              </h2>

              <p className="text-sm sm:text-base lg:text-lg 2xl:text-xl text-gray-500 mb-6">
                Email at <a
                  href="mailto:Triovation.co@gmail.com"
                  className="font-semibold hover:text-sky-500 transition-colors focus:outline-none focus:underline"
                >
                  Triovation.co@gmail.com
                </a>
              </p>

              <button
                onClick={() => window.dispatchEvent(new Event("open-enquiry-form"))}
                className="group relative overflow-hidden px-7 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-blue-400 text-white font-semibold tracking-wide shadow-md transition-all duration-300 hover:shadow-xl hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                type="button"
                aria-label="Open contact form for corporate bulk gifting enquiry"
              >
                <span className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition" aria-hidden="true"></span>
                Contact Us
              </button>
            </div>
          </div>
        </section>

      </div>
      <WhatsAppButton />


    </div>

  );
};

export default Products;