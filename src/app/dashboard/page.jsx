"use client";
import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import useUser from "../hook/useUser";
import SideBar from "./components/SideBar";
import { Menu, X } from "lucide-react";
import { toast } from "react-toastify";
import { useSession } from "next-auth/react";
import TaskContent from "./components/projectContent";
import DashboardStats from "./components/DashboardStats";
import DashboardSidebar from "./components/DashboardSidebar";

const Dashboard = () => {
  const [isOpen, setIsOpen] = useState(true);
  const [activeItem, setActiveItem] = useState(0);
  const [isWide, setIsWide] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [cloudinaryUrl, setCloudinaryUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const userID = session?.user?._id;
  const { data: project = [] } = useQuery({
    queryKey: ["project", userID],
    queryFn: async () => {
      const response = await fetch("/api/project");

      if (!response.ok) {
        toast.warning("Something went wrong");
        return [];
      }
      return response.json();
    },
    enabled: !!userID,
  });

  const selectedProjectId = project.some(
    (item) => String(item._id) === activeProjectId,
  )
    ? activeProjectId
    : String(project[0]?._id ?? "");

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", selectedProjectId],
    queryFn: async () => {
      const response = await fetch(
        `/api/tasks?projectId=${encodeURIComponent(selectedProjectId)}`,
      );
      if (!response.ok) throw new Error("Failed to fetch tasks");
      return response.json();
    },
    enabled: !!userID && !!selectedProjectId,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["projectMembers", selectedProjectId],
    queryFn: async () => {
      const response = await fetch(
        `/api/projectMembers?projectId=${encodeURIComponent(selectedProjectId)}`,
      );
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!userID && !!selectedProjectId,
  });

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      tags: [], // important
    },
  });


// image hosting
  const uploadToCloudinary = async (file) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append(
        "upload_preset",
        process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET,
      );

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: "POST", body: formData },
      );
      const data = await res.json();
      if (data.secure_url) {
        setCloudinaryUrl(data.secure_url);
      } else {
        alert("Image upload failed. Please try again.");
      }
    } catch (err) {
      console.error("Cloudinary upload error:", err);
      alert("Image upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProfileImageFile(file);
    setCloudinaryUrl(null);

    // Local preview
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result); // ← was setProfilePreview
    reader.readAsDataURL(file);
    setValue("coverPhoto", file, { shouldValidate: true });

    await uploadToCloudinary(file);
  };

  // Watch tags value from form
  const formTags = useWatch({ control, name: "tags", defaultValue: [] }) || [];

  // add and remove tag
  const addTag = (e) => {
    if (e.key === "Enter" && tagInput.trim()) {
      e.preventDefault();

      const newTags = [...formTags, tagInput.trim()];

      setValue("tags", newTags); // ← Important: Update form state
      setTagInput("");
      setShowTagInput(false);
    }
  };

  const removeTag = (index) => {
    const newTags = formTags.filter((_, i) => i !== index);
    setValue("tags", newTags); // ← Important: Update form state
  };

  useEffect(() => {
    const updateWidth = () => setIsWide(window.innerWidth >= 1024);
    const frame = window.requestAnimationFrame(() => {
      updateWidth();
      setMounted(true);
    });
    window.addEventListener("resize", updateWidth);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateWidth);
    };
  }, []);

  if (!mounted) {
    return null;
  }

  // add projects task
  const handleAddTask = async (data) => {
    if (!session?.user?._id) {
      toast.warning("Please login first");
      return;
    }
    if (!selectedProjectId) {
      toast.warning("Create a project before adding tasks");
      return;
    }
    const formData = {
      ...data,
      photoURL: cloudinaryUrl ?? null,
      projectId: selectedProjectId,
      status: "todo",
    };
    const result = await fetch(`/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });

    const responseData = await result.json();

    if (result.ok) {
      await queryClient.invalidateQueries({
        queryKey: ["tasks", selectedProjectId],
      });
      reset({ tags: [], assigneeId: "" });
      setImagePreview(null);
      setCloudinaryUrl(null);
      setProfileImageFile(null);
      toast.success("Task created");
      setIsModalOpen(false);
    } else {
      toast.error(responseData?.error || "Failed to create task");
    }
  };

  const handleTaskComplete = async (taskId, isComplete) => {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: isComplete ? "done" : "todo" }),
    });

    if (!response.ok) {
      toast.error("Failed to update task status");
    }
    await queryClient.invalidateQueries({
      queryKey: ["tasks", selectedProjectId],
    });
  };

  // add create project
  const handleCreateProject = async (projectData) => {
    const response = await fetch("/api/project", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(projectData),
    });
    const result = await response.json();

    if (!response.ok) {
      toast.error(result?.error || "Failed to create project");
      return false;
    }

    await queryClient.invalidateQueries({ queryKey: ["project", userID] });
    setActiveProjectId(String(result._id));
    toast.success("Project created");
    return true;
  };

  const handleProjectComplete = async (project, isComplete) => {
    try {
      const response = await fetch(
        `/api/project/${encodeURIComponent(project._id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: isComplete ? "completed" : "open",
          }),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        toast.error(result?.error || "Failed to update project status");
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["project", userID] });
      toast.success(isComplete ? "Project completed" : "Project reopened");
    } catch (error) {
      console.error("Failed to update project status:", error);
      toast.error("Failed to update project status");
    }
  };

  const handleUpdateTask = async (taskId, patch) => {
  const response = await fetch(`/api/tasks/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await response.json();
  if (!response.ok) {
    toast.error(data?.error || "Failed to update task");
    return;
  }
  await queryClient.invalidateQueries({ queryKey: ["tasks", selectedProjectId] });
};

  return (
    <div className="flex min-h-screen bg-[#f9f9ff] dark:bg-[#293040]">
      {/* Sidebar */}
      <aside
        className={`
          ${isOpen ? "translate-x-0" : "-translate-x-full"} 
          lg:translate-x-0
          fixed lg:relative
          top-0 left-0
          h-screen
          w-full md:w-72 lg:w-80
          bg-[#f9f9ff] dark:bg-[#293040]
          
          shadow-md lg:shadow-none
          transition-transform duration-300 ease-in-out
          z-40
          overflow-y-auto
        `}
      >
        <SideBar
          isOpen={isOpen}
          setIsOpen={setIsOpen}
          isWide={isWide}
          isModalOpen={isModalOpen}
          setIsModalOpen={setIsModalOpen}
          handleSubmit={handleSubmit}
          handleAddTask={handleAddTask}
          register={register}
          errors={errors}
          handleImageChange={handleImageChange}
          imagePreview={imagePreview}
          cloudinaryUrl={cloudinaryUrl}
          uploading={uploading}
          formTags={formTags}
          removeTag={removeTag}
          addTag={addTag}
          showTagInput={showTagInput}
          setShowTagInput={setShowTagInput}
          setTagInput={setTagInput}
          tagInput={tagInput}
          members={members}
        />
      </aside>

      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-[#f9f9ff] dark:bg-[#343c4e] text-[#141b2b] dark:text-[#edf0ff] border border-[#c7c4d8] dark:border-[#464555] rounded-lg shadow-md hover:shadow-lg transition-shadow"
        aria-label={isOpen ? "Close sidebar" : "Open sidebar"}
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setIsOpen(false)}
          role="presentation"
        />
      )}

      {/* Main Content */}
      <main className="flex-1 w-full overflow-y-auto">
        <div className="p-6 lg:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Main Content Area */}
            <div className="lg:col-span-3">
              <DashboardStats tasks={tasks} />
              <TaskContent
                session={session}
                projects={project}
                activeProjectId={selectedProjectId}
                onProjectChange={setActiveProjectId}
                onCreateProject={handleCreateProject}
                onProjectComplete={handleProjectComplete}
                tasks={tasks}
                onCompleteChange={handleTaskComplete}
                members={members}
              />
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              <DashboardSidebar projects={project} session={session} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;