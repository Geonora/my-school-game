import { redirect } from "next/navigation";

type Props = { params: Promise<{ lessonId: string }> };

export default async function LessonReviewRedirect({ params }: Props) {
  const { lessonId } = await params;
  redirect(`/teacher/lessons/${lessonId}/edit`);
}
