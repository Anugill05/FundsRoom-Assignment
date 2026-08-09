import { FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as productService from '../services/product.service';
import { Product } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/EmptyState';
import { Pagination } from '../components/ui/Pagination';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { IconBox, IconEdit, IconPlus, IconStock, IconTrash } from '../components/icons';
import { formatCurrency } from '../utils/format';
import { ApiRequestError } from '../services/apiClient';

interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  unitPrice: string;
  stock: string;
  minStock: string;
  location: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  sku: '',
  category: '',
  unitPrice: '',
  stock: '0',
  minStock: '5',
  location: '',
};

export function ProductsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [lowStockOnly, setLowStockOnly] = useState(searchParams.get('lowStockOnly') === 'true');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockType, setStockType] = useState<'IN' | 'OUT'>('IN');
  const [stockQty, setStockQty] = useState('');
  const [stockReason, setStockReason] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const canWrite = user?.role === 'ADMIN' || user?.role === 'WAREHOUSE';
  const pageSize = 10;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productService.listProducts({ page, pageSize, search, category, lowStockOnly });
      setProducts(res.data);
      setTotalPages(res.meta.totalPages);
      setTotal(res.meta.total);
    } catch {
      setError('Could not load products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    productService.listCategories().then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, category, lowStockOnly]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    load();
  };

  const toggleLowStock = () => {
    const next = !lowStockOnly;
    setLowStockOnly(next);
    setPage(1);
    setSearchParams(next ? { lowStockOnly: 'true' } : {});
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setShowForm(true);
  };

  const openEdit = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      unitPrice: String(product.unitPrice),
      stock: String(product.stock),
      minStock: String(product.minStock),
      location: product.location ?? '',
    });
    setFormErrors({});
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormErrors({});
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        category: form.category,
        unitPrice: Number(form.unitPrice),
        minStock: Number(form.minStock),
        location: form.location || undefined,
      };
      if (editingId) {
        await productService.updateProduct(editingId, payload);
        showToast('Product updated', 'success');
      } else {
        await productService.createProduct({ ...payload, stock: Number(form.stock) });
        showToast('Product created', 'success');
      }
      setShowForm(false);
      load();
    } catch (err) {
      if (err instanceof ApiRequestError && err.errors) {
        const map: Record<string, string> = {};
        err.errors.forEach((e) => (map[e.path] = e.message));
        setFormErrors(map);
      } else if (err instanceof ApiRequestError) {
        showToast(err.message, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openStockModal = (product: Product, type: 'IN' | 'OUT') => {
    setStockTarget(product);
    setStockType(type);
    setStockQty('');
    setStockReason('');
  };

  const handleStockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    setSubmitting(true);
    try {
      await productService.adjustStock(stockTarget.id, stockType, Number(stockQty), stockReason);
      showToast(`Stock ${stockType === 'IN' ? 'added' : 'removed'} successfully`, 'success');
      setStockTarget(null);
      load();
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await productService.deleteProduct(deleteTarget.id);
      showToast('Product deactivated', 'success');
      setDeleteTarget(null);
      load();
    } catch (err) {
      if (err instanceof ApiRequestError) showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-header__title">Products</h1>
          <p className="page-header__subtitle">Manage your products and inventory.</p>
        </div>
        <div className="page-header__actions">
          {canWrite && (
            <button className="btn btn-accent" onClick={openCreate}>
              <IconPlus /> Add Product
            </button>
          )}
        </div>
      </div>

      <div className="surface surface-pad">
        <form className="filters-bar" onSubmit={handleSearchSubmit} style={{ marginBottom: 16 }}>
          <input
            className="input search-input"
            placeholder="Search products by name, SKU or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            <option value="">All Category</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button type="button" className={`btn ${lowStockOnly ? 'btn-primary' : 'btn-secondary'}`} onClick={toggleLowStock}>
            Low stock only
          </button>
          <button className="btn btn-secondary" type="submit">
            Search
          </button>
        </form>

        {loading && <PageLoader />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && products.length === 0 && (
          <EmptyState icon={<IconBox />} title="No products found" description="Try adjusting your filters, or add your first product." />
        )}

        {!loading && !error && products.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>SKU / Code</th>
                    <th>Category</th>
                    <th>Unit Price</th>
                    <th>Stock</th>
                    <th>Min Stock</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const isLow = p.stock <= p.minStock;
                    return (
                      <tr key={p.id}>
                        <td className="cell-primary">{p.name}</td>
                        <td className="cell-muted">{p.sku}</td>
                        <td>{p.category}</td>
                        <td>{formatCurrency(p.unitPrice)}</td>
                        <td>{p.stock}</td>
                        <td className="cell-muted">{p.minStock}</td>
                        <td>
                          <span className={`badge ${isLow ? 'badge-danger' : 'badge-success'}`}>
                            {isLow ? 'Low Stock' : 'In Stock'}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            {canWrite && (
                              <>
                                <button
                                  className="btn-icon"
                                  title="Add stock (IN)"
                                  onClick={() => openStockModal(p, 'IN')}
                                >
                                  <IconStock />
                                </button>
                                <button className="btn-icon" title="Remove stock (OUT)" onClick={() => openStockModal(p, 'OUT')}>
                                  <IconBox />
                                </button>
                                <button className="btn-icon" title="Edit product" onClick={() => openEdit(p)}>
                                  <IconEdit />
                                </button>
                              </>
                            )}
                            {user?.role === 'ADMIN' && (
                              <button className="btn-icon" title="Deactivate product" onClick={() => setDeleteTarget(p)}>
                                <IconTrash />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </>
        )}
      </div>

      {showForm && (
        <Modal
          title={editingId ? 'Edit Product' : 'Add Product'}
          onClose={() => setShowForm(false)}
          width={640}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="btn btn-accent" form="product-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Product'}
              </button>
            </>
          }
        >
          <form id="product-form" className="form-grid" onSubmit={handleSubmit}>
            <div className="field">
              <label>Product Name</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="field">
              <label>SKU / Code</label>
              <input
                className={`input ${formErrors.sku ? 'has-error' : ''}`}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                required
              />
              {formErrors.sku && <span className="field-error">{formErrors.sku}</span>}
            </div>
            <div className="field">
              <label>Category</label>
              <input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
            </div>
            <div className="field">
              <label>Unit Price (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="input"
                value={form.unitPrice}
                onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                required
              />
            </div>
            {!editingId && (
              <div className="field">
                <label>Opening Stock</label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
            )}
            <div className="field">
              <label>Minimum Stock Alert</label>
              <input
                type="number"
                min="0"
                className="input"
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: e.target.value })}
              />
            </div>
            <div className="field field-full">
              <label>Warehouse / Location</label>
              <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
          </form>
        </Modal>
      )}

      {stockTarget && (
        <Modal
          title={`${stockType === 'IN' ? 'Add' : 'Remove'} Stock - ${stockTarget.name}`}
          onClose={() => setStockTarget(null)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setStockTarget(null)}>
                Cancel
              </button>
              <button className="btn btn-accent" form="stock-form" type="submit" disabled={submitting}>
                {submitting ? 'Saving...' : 'Confirm'}
              </button>
            </>
          }
        >
          <form id="stock-form" className="flex" style={{ flexDirection: 'column', gap: 16 }} onSubmit={handleStockSubmit}>
            <p className="text-secondary">
              Current stock: <strong>{stockTarget.stock}</strong>
            </p>
            <div className="field">
              <label>Quantity</label>
              <input
                type="number"
                min="1"
                className="input"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Reason</label>
              <input
                className="input"
                placeholder={stockType === 'IN' ? 'e.g. Purchase order received' : 'e.g. Damaged goods'}
                value={stockReason}
                onChange={(e) => setStockReason(e.target.value)}
                required
              />
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Deactivate product"
          message={`Are you sure you want to deactivate ${deleteTarget.name}? It will no longer appear in product lists or new challans.`}
          confirmLabel="Deactivate"
          danger
          isSubmitting={submitting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
