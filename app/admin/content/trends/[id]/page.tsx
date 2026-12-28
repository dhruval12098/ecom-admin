'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LinkField } from '@/components/admin/link-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Save } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

type Trend = {
  id: number;
  title: string;
  description: string;
  imageUrl: string;
  linkUrl: string;
};

export default function EditTrendPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const trendId = params?.id;

  const [trend, setTrend] = useState<Trend | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTrend = async () => {
      if (!trendId) return;
      try {
        const response = await apiFetch(`${API_BASE_URL}/api/trends/${trendId}`);
        const result = await response.json();
        if (!result.success || !result.data) {
          throw new Error(result.error || 'Failed to load trend');
        }
        setTrend({
          id: result.data.id,
          title: result.data.title || '',
          description: result.data.description || '',
          imageUrl: result.data.image_url || '',
          linkUrl: result.data.link_url || ''
        });
      } catch (err: any) {
        setError(err?.message || 'Failed to load trend');
      }
    };
    fetchTrend();
  }, [trendId]);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !trend) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Max file size is 2 MB.');
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 2 MB.',
        variant: 'destructive'
      });
      event.currentTarget.value = '';
      return;
    }

    setIsUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);
      formData.append('contentType', file.type);
      formData.append('folder', 'trends');

      const response = await apiFetch(`${API_BASE_URL}/api/storage`, {
        method: 'POST',
        body: formData
      });
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Upload failed');
      }
      setTrend((prev) => (prev ? { ...prev, imageUrl: result.data.publicUrl } : prev));
    } catch (err: any) {
      setError(err?.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!trend) return;
    if (!trend.title || !trend.description || !trend.imageUrl) {
      setError('Title, description, and image are required.');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const response = await apiFetch(`${API_BASE_URL}/api/trends/${trend.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trend.title,
          description: trend.description,
          imageUrl: trend.imageUrl,
          linkUrl: trend.linkUrl || null
        })
      });
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Save failed');
      }
      toast({
        title: 'Saved',
        description: 'Trend updated successfully.'
      });
      router.push('/admin/content?tab=trends');
    } catch (err: any) {
      setError(err?.message || 'Save failed');
    } finally {
      setIsSaving(false);
    }
  };

  if (!trend) {
    return (
      <div className="text-muted-foreground">Loading trend...</div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button aria-label="Back" variant="outline" size="icon" asChild>
          <Link href="/admin/content?tab=trends">
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Edit Trend</h1>
          <p className="text-muted-foreground text-sm mt-1">Update trend content and link.</p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input id="title" value={trend.title} onChange={(e) => setTrend({ ...trend, title: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" value={trend.description} onChange={(e) => setTrend({ ...trend, description: e.target.value })} rows={3} />
        </div>
        <div>
          <Label htmlFor="image">Image</Label>
          <div className="flex items-center gap-4">
            <Input id="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={handleImageUpload} disabled={isUploading} />
            {trend.imageUrl && <img src={trend.imageUrl} alt="Trend" className="w-24 h-16 object-cover rounded" />}
          </div>
        </div>
        <LinkField
          id="link"
          label="Link"
          value={trend.linkUrl}
          onChange={(linkUrl) => setTrend((prev) => (prev ? { ...prev, linkUrl } : prev))}
          wizardTitle="Select Link Target for Trend"
        />
        {error && <div className="text-destructive text-sm">{error}</div>}
        <div className="flex gap-2">
          <Button className="gap-2" onClick={handleSave} disabled={isSaving}>
            <Save className="w-4 h-4" />
            Save Changes
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/content?tab=trends">Cancel</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
