'use client';

import { TableState } from '@/components/admin/table-state';
import { Thumb } from '@/components/admin/thumb';
import type { CategoryNode, ListProduct } from '@/lib/product-list';
import { useEffect, useState } from 'react';
import { showError } from '@/lib/show-error';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Plus, Upload, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { slugify } from '@/lib/slugify';
import { apiFetch } from '@/lib/api-client';
import { showThenRefresh } from '@/lib/use-api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;


type Product = {
  id: number;
  name: string;
  slug: string;
};

type Subcategory = {
  id: number;
  name: string;
  slug: string;
  image?: string;
  image_url?: string;
  category_id: number;
  products?: Product[];
};

export default function CategoryDetailsPage() {
  const params = useParams();
  const categoryId = params.categoryId as string;
  const { toast } = useToast();
  const [categoryName, setCategoryName] = useState('Category');
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newSub, setNewSub] = useState({ name: '', slug: '', imageUrl: '' });
  const [isUploading, setIsUploading] = useState(false);
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editSub, setEditSub] = useState({ name: '', slug: '', imageUrl: '' });
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Subcategory | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingSub, setIsSavingSub] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        let tree: CategoryNode[] = [];
        let products: ListProduct[] = [];
        // Both lists are often known already: then the page is filled at once.
        const fill = () => {
          const found = tree.find((category) => String(category.id) === categoryId);
          if (!found) return;
          setCategoryName(found.name);
          setSubcategories(((found.subcategories || []) as (Subcategory & { image?: string | null })[]).map((sub) => ({
            ...sub,
            image_url: sub.image_url || sub.image || null,
            products: products.filter((product) => product.subcategory_id === sub.id)
          })) as unknown as Subcategory[]);
          setIsLoading(false);
        };
        await Promise.all([
          showThenRefresh<CategoryNode[]>('/api/categories/tree', (data) => { tree = data; fill(); }),
          showThenRefresh<ListProduct[]>('/api/products/list', (data) => { products = data; fill(); })
        ]);
      } catch (error) {
        showError('Failed to load category', error);
      } finally {
        setIsLoading(false);
      }
    };
    if (categoryId) {
      fetchData();
    }
  }, [categoryId, toast]);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 2 MB.',
        variant: 'destructive',
      });
      event.currentTarget.value = '';
      return;
    }
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      formData.append('contentType', file.type);
      const response = await apiFetch(`${API_BASE_URL}/api/subcategories/upload`, {
        method: 'POST',
        body: formData,
      });
      const result = await response.json();
      if (result.success) {
        setNewSub(prev => ({ ...prev, imageUrl: result.data.publicUrl }));
        toast({
          title: 'Success',
          description: 'Image uploaded successfully.',
        });
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error) {
      showError('Image upload failed', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleEditImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 2 MB.',
        variant: 'destructive',
      });
      event.currentTarget.value = '';
      return;
    }
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      formData.append('contentType', file.type);
      const response = await apiFetch(`${API_BASE_URL}/api/subcategories/upload`, {
        method: 'POST',
        body: formData,
      });
      const result = await response.json();
      if (result.success) {
        setEditSub(prev => ({ ...prev, imageUrl: result.data.publicUrl }));
        toast({
          title: 'Success',
          description: 'Image uploaded successfully.',
        });
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error) {
      showError('Image upload failed', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddSubcategory = async () => {
    if (isSavingSub) return;
    if (!newSub.name.trim()) {
      toast({
        title: 'Error',
        description: 'Subcategory name is required.',
        variant: 'destructive',
      });
      return;
    }
    const slug = slugify(newSub.slug || newSub.name);
    setIsSavingSub(true);
    try {
      const response = await apiFetch(`${API_BASE_URL}/api/subcategories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId: Number(categoryId),
          name: newSub.name,
          slug,
          imageUrl: newSub.imageUrl || null
        })
      });
      const result = await response.json();
      if (result.success) {
        setSubcategories(prev => [...prev, result.data]);
        setNewSub({ name: '', slug: '', imageUrl: '' });
        setIsAdding(false);
        toast({
          title: 'Success',
          description: 'Subcategory added successfully.',
        });
      } else {
        throw new Error(result.error || 'Create failed');
      }
    } catch (error) {
      showError('Failed to add subcategory', error);
    } finally {
      setIsSavingSub(false);
    }
  };

  const handleEditSubcategory = async () => {
    if (!editingSubId) return;
    if (!editSub.name.trim()) {
      toast({
        title: 'Error',
        description: 'Subcategory name is required.',
        variant: 'destructive',
      });
      return;
    }
    const slug = slugify(editSub.slug || editSub.name);
    try {
      const response = await apiFetch(`${API_BASE_URL}/api/subcategories/${editingSubId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId: Number(categoryId),
          name: editSub.name,
          slug,
          imageUrl: editSub.imageUrl || null,
        }),
      });
      const result = await response.json();
      if (result.success) {
        setSubcategories(prev =>
          prev.map(s =>
            s.id === editingSubId
              ? { ...s, name: editSub.name, slug, image_url: editSub.imageUrl || s.image_url }
              : s
          )
        );
        setEditingSubId(null);
        setEditSub({ name: '', slug: '', imageUrl: '' });
        setIsEditOpen(false);
        toast({
          title: 'Success',
          description: 'Subcategory updated successfully.',
        });
      } else {
        throw new Error(result.error || 'Update failed');
      }
    } catch (error) {
      showError('Failed to update subcategory', error);
    }
  };

  const openEdit = (sub: Subcategory) => {
    setEditingSubId(sub.id);
    setEditSub({ name: sub.name, slug: sub.slug, imageUrl: sub.image_url || '' });
    setIsEditOpen(true);
  };

  const openDeleteModal = (sub: Subcategory) => {
    setDeleteTarget(sub);
    setIsDeleteOpen(true);
  };

  const closeDeleteModal = () => {
    setIsDeleteOpen(false);
    setDeleteTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const response = await apiFetch(`${API_BASE_URL}/api/subcategories/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Delete failed');
      setSubcategories(prev => prev.filter(s => s.id !== deleteTarget.id));
      closeDeleteModal();
      toast({
        title: 'Deleted',
        description: 'Subcategory removed successfully.',
      });
    } catch (error) {
      showError('Failed to delete subcategory', error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button aria-label="Back" variant="outline" size="icon" asChild>
            <Link href="/admin/categories">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{categoryName}</h1>
            <p className="text-muted-foreground text-sm mt-1">Manage subcategories</p>
          </div>
          <div className="ml-auto">
            <Button className="gap-2" onClick={() => setIsAdding(true)}>
              <Plus className="w-4 h-4" />
              Add Subcategory
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-muted/60 text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Subcategory</th>
                  <th className="px-4 py-3 text-left font-medium">Products</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {subcategories.map((sub) => (
                  <tr key={sub.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Thumb src={sub.image_url} />
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground">{sub.name}</div>
                          <div className="text-xs text-muted-foreground">/{sub.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{sub.products?.length ?? 0}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(sub)}>Edit</Button>
                        <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => openDeleteModal(sub)}>Delete</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                <TableState columns={3} rows={3} isLoading={isLoading} isEmpty={subcategories.length === 0} empty="No subcategories yet." />
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Dialog open={isAdding} onOpenChange={setIsAdding}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Subcategory</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="subcategory-name" className="block text-sm font-medium text-foreground mb-2">Subcategory Name</label>
              <input id="subcategory-name"
                type="text"
                value={newSub.name}
                onChange={(e) => setNewSub({ ...newSub, name: e.target.value })}
                className="w-full px-4 py-2 rounded-md bg-background border border-border"
              />
            </div>
            <div>
              <label htmlFor="slug-optional" className="block text-sm font-medium text-foreground mb-2">Slug (optional)</label>
              <input id="slug-optional"
                type="text"
                value={newSub.slug}
                onChange={(e) => setNewSub({ ...newSub, slug: e.target.value })}
                className="w-full px-4 py-2 rounded-md bg-background border border-border"
              />
            </div>
            <div>
              <label htmlFor="image" className="block text-sm font-medium text-foreground mb-2">Image</label>
              <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                <input id="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                />
              </div>
              {newSub.imageUrl && (
                <div className="mt-3 flex items-center gap-3">
                  <img
                    src={newSub.imageUrl}
                    alt="Subcategory"
                    className="w-20 h-20 object-cover rounded-md border"
                  />
                  <span className="text-xs text-muted-foreground">Preview</span>
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsAdding(false)} disabled={isSavingSub}>Cancel</Button>
            <Button onClick={handleAddSubcategory} disabled={isSavingSub || isUploading}>{isSavingSub ? 'Saving...' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isEditOpen && editingSubId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setIsEditOpen(false);
            setEditingSubId(null);
          } else {
            setIsEditOpen(true);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Subcategory</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="subcategory-name-2" className="block text-xs font-medium text-foreground mb-2">Subcategory Name</label>
              <input id="subcategory-name-2"
                type="text"
                value={editSub.name}
                onChange={(e) => setEditSub({ ...editSub, name: e.target.value })}
                className="w-full px-3 py-2 rounded-md bg-background border border-border text-sm"
              />
            </div>
            <div>
              <label htmlFor="slug-optional-2" className="block text-xs font-medium text-foreground mb-2">Slug (optional)</label>
              <input id="slug-optional-2"
                type="text"
                value={editSub.slug}
                onChange={(e) => setEditSub({ ...editSub, slug: e.target.value })}
                className="w-full px-3 py-2 rounded-md bg-background border border-border text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-2">Display Image</label>
              <div className="flex items-center gap-3">
                <Button asChild variant="outline" className="gap-2">
                  <label className="inline-flex items-center justify-center rounded-md bg-secondary text-foreground text-xs font-medium px-3 py-2 shadow-none border border-border cursor-pointer">
                    Choose File
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={handleEditImageUpload}
                      disabled={isUploading}
                      className="sr-only"
                    />
                  </label>
                </Button>
                {editSub.imageUrl ? (
                  <img
                    src={editSub.imageUrl}
                    alt="Subcategory"
                    className="w-16 h-16 object-cover rounded-md border"
                  />
                ) : (
                  <span className="text-xs text-muted-foreground">No image</span>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setIsEditOpen(false);
                setEditingSubId(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleEditSubcategory}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteOpen && !!deleteTarget} onOpenChange={(open) => {
        if (!open) closeDeleteModal();
      }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Delete Subcategory</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-foreground" />
              <span>This action cannot be undone.</span>
            </div>
            <div className="text-sm text-muted-foreground">
              <span className="font-semibold">{deleteTarget?.name}</span> can only be deleted when it has no products.
            </div>
            <div className="border border-border rounded-lg max-h-56 overflow-auto">
              {deleteTarget?.products && deleteTarget.products.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {deleteTarget.products.map((product) => (
                    <li key={product.id} className="px-4 py-2 text-sm text-muted-foreground">
                      {product.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-4 py-3 text-sm text-muted-foreground">No products found in this subcategory.</div>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              Products in this list must be moved to another subcategory first.
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={closeDeleteModal} disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              Delete Subcategory
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
