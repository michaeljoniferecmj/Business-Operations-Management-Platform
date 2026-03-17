"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { format } from "date-fns"
import { User } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/layout/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { PageSkeleton } from "@/components/shared/loading-skeleton"
import { useCurrentUser } from "@/hooks/use-current-user"

interface ProfileFormValues {
  phone: string
  address: string
  emergencyContact: string
}

export default function ProfilePage() {
  const { user } = useCurrentUser()
  const queryClient = useQueryClient()

  const { data: profileData, isLoading } = useQuery({
    queryKey: ["self-service-profile"],
    queryFn: async () => {
      const res = await fetch("/api/self-service/profile")
      if (!res.ok) throw new Error("Failed to fetch profile")
      return res.json()
    },
    enabled: !!user?.employeeId,
  })

  const profile = profileData?.data

  const form = useForm<ProfileFormValues>({
    values: {
      phone: profile?.phone ?? "",
      address: profile?.address ?? "",
      emergencyContact: profile?.emergencyContact ?? "",
    },
  })

  const updateMutation = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const res = await fetch("/api/self-service/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: values.phone || null,
          address: values.address || null,
          emergencyContact: values.emergencyContact || null,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to update profile")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Profile updated successfully")
      queryClient.invalidateQueries({ queryKey: ["self-service-profile"] })
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const onSubmit = (values: ProfileFormValues) => {
    updateMutation.mutate(values)
  }

  if (isLoading) return <PageSkeleton />

  if (!user?.employeeId || !profile) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Profile" description="View and update your personal information" />
        <Card>
          <CardContent className="py-12 text-center">
            <User className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No Employee Record</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your account is not linked to an employee record. Please contact your administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile" description="View and update your personal information" />

      {/* Read-only Information */}
      <Card>
        <CardHeader>
          <CardTitle>Employee Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground">Employee Code</p>
              <p className="font-medium">{profile.employeeCode}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="font-medium">{profile.firstName} {profile.lastName}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Position</p>
              <p className="font-medium">{profile.position}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Department</p>
              <p className="font-medium">{profile.department}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Employment Type</p>
              <p className="font-medium">{profile.employmentType}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Hire Date</p>
              <p className="font-medium">{format(new Date(profile.hireDate), "MMM d, yyyy")}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* Editable Contact Information */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  placeholder="Enter your phone number"
                  {...form.register("phone")}
                />
                {form.formState.errors.phone && (
                  <p className="text-sm text-destructive">{form.formState.errors.phone.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergencyContact">Emergency Contact</Label>
                <Input
                  id="emergencyContact"
                  placeholder="Enter emergency contact"
                  {...form.register("emergencyContact")}
                />
                {form.formState.errors.emergencyContact && (
                  <p className="text-sm text-destructive">{form.formState.errors.emergencyContact.message}</p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                placeholder="Enter your address"
                {...form.register("address")}
              />
              {form.formState.errors.address && (
                <p className="text-sm text-destructive">{form.formState.errors.address.message}</p>
              )}
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
