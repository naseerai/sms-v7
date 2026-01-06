
"use client";
export const dynamic = "force-dynamic";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  StudentDetails,
  StudyingYear,
  FeeSummaryData,
  Payment,
  FIXED_TERMS,
} from "@/types";
import { FeeSummaryTable } from "@/components/fee-collection/FeeSummaryTable";

import { OutstandingInvoices } from "@/components/fee-collection/OutstandingInvoices";
import { PaymentHistory } from "@/components/fee-collection/PaymentHistory";
import { PaymentDialog } from "@/components/fee-collection/PaymentDialog"; // Import PaymentDialog

const BASE_FEE_TYPES = ['Tuition Fee', 'Management Fee', 'JVD Fee'];

export default function StudentFeesPage() {
  type StudentListItem = {
  id: string;
  name: string;
  roll_number: string;
};

  const [students, setStudents] = useState<StudentListItem[]>([]);

  const [selectedStudent, setSelectedStudent] = useState<StudentListItem | null>(null);
  


  const [studyingYears, setStudyingYears] = useState<StudyingYear[]>([]);
  const [searchText, setSearchText] = useState("");
  const [isPayDialogOpen, setIsPayDialogOpen] = useState(false);
  const [paymentDialogInitialState, setPaymentDialogInitialState] = useState<{ fee_item_name: string, payment_year: string, term_name: string } | null>(null);
  const [studentPayments, setStudentPayments] = useState<Payment[]>([]);
  const [studentInvoices, setStudentInvoices] = useState<any[]>([]); // Using any for now, will refine with Invoice type

  const searchParams = useSearchParams();
  const studentId = searchParams.get("studentId");

  const [isLoading, setIsLoading] = useState(false);

  const fetchStudentFinancials = async (studentId: string) => {
    const [paymentsRes, invoicesRes] = await Promise.all([
      supabase.from('payments').select('*').eq('student_id', studentId).order('created_at', { ascending: false }),
      supabase.from('invoices').select('*').eq('student_id', studentId).eq('status', 'unpaid').order('due_date', { ascending: true })
    ]);

    if (paymentsRes.error) toast.error("Failed to fetch payments.");
    else setStudentPayments(paymentsRes.data as Payment[] || []);

    if (invoicesRes.error) toast.error("Failed to fetch outstanding invoices.");
    else setStudentInvoices(invoicesRes.data || []);
  };

  useEffect(() => {
    if (studentId) {
      const fetchStudentDetails = async () => {
        setIsLoading(true);
        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("*, student_types(name), academic_years(*)")
          .eq("id", studentId)
          .single();

        if (studentError) {
          toast.error("Failed to fetch student details.");
          setIsLoading(false);
          return;
        }

        const { data: studyingYearData, error: studyingYearError } = await supabase
          .from("studying_years")
          .select("*")
          .order("name", { ascending: false });

        if (studyingYearError) {
          toast.error("Failed to fetch studying years.");
          setIsLoading(false);
          return;
        }

        setStudyingYears(studyingYearData || []);
        setSelectedStudent(studentData);
        await fetchStudentFinancials(studentData.id);
        setIsLoading(false);
      };

      fetchStudentDetails();
    }
  }, [studentId]);

  useEffect(() => {
    const fetchStudents = async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, name, roll_number")
        .order("name", { ascending: true });

      if (error) {
        toast.error("Failed to fetch students.");
        return;
      }
      setStudents(data || []);
    };
    fetchStudents();
  }, []);

  const filteredStudents = useMemo(() => {
    if (!searchText) return students;
    return students.filter((student) =>
      student.name.toLowerCase().includes(searchText.toLowerCase()) ||
      student.roll_number.toLowerCase().includes(searchText.toLowerCase())
    );
  }, [students, searchText]);

  const feeSummaryData: FeeSummaryData = useMemo(() => {
    if (!selectedStudent) return {};

    const summary: FeeSummaryData = {};

    // Initialize summary structure with all years, fee types, and terms
    

    // Populate total and concession from fee_details
    

    // Populate paid amounts from payments
    studentPayments.forEach(payment => {
      const parts = payment.fee_type.split(' - ');
      if (parts.length === 3) {
        const year = parts[0].trim();
        const term = parts[1].trim();
        const feeType = parts[2].trim();
        if (summary[year]?.[feeType]?.[term]) {
          summary[year][feeType][term].paid += payment.amount;
        }
      }
    });

    // Calculate balances
    Object.keys(summary).forEach(year => {
      Object.keys(summary[year]).forEach(feeType => {
        Object.keys(summary[year][feeType]).forEach(term => {
          const termData = summary[year][feeType][term];
          termData.balance = Math.max(0, termData.total - termData.concession - termData.paid);
        });
      });
    });

    return summary;
  }, [selectedStudent, studentPayments]);

  const handlePaymentSuccess = async () => {
    if (selectedStudent) {
      await fetchStudentFinancials(selectedStudent.id);
    }
    setIsPayDialogOpen(false);
  };

 const handlePayClick = (feeType: string, termName: string) => {
  if (!selectedStudent) return;

  setPaymentDialogInitialState({
    fee_item_name: feeType,
    payment_year: "",   // we don’t have year in this page
    term_name: termName
  });

  setIsPayDialogOpen(true);
};


  const handleCollectOtherClick = () => {
    if (!selectedStudent) return;
    setPaymentDialogInitialState({ fee_item_name: "", payment_year: "Other", term_name: "" });
    setIsPayDialogOpen(true);
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><p>Loading student details...</p></div>;
  }

  return (
    <div className="min-h-screen bg-muted/40 flex flex-col items-center p-4 sm:p-8">
      <div className="w-full max-w-6xl space-y-6">
        <div className="print-hidden">
  <Card>
    <CardHeader>
      <CardTitle>Student Fee Portal</CardTitle>
      <CardDescription>
        Search for a student to view their fee structure and payment history.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <div className="flex flex-col sm:flex-row gap-4">
        <Input
          placeholder="Search by name or roll number..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="flex-grow"
        />
        <Select
          onValueChange={(value) => {
            const student = students.find((s) => s.id === value);
            setSelectedStudent(student || null);
            if (student) {
              fetchStudentFinancials(student.id);
            }
          }}
          value={selectedStudent?.id || ""}
        >
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Select a student" />
          </SelectTrigger>
          <SelectContent>
            {filteredStudents.map((student) => (
              <SelectItem key={student.id} value={student.id}>
                {student.name} ({student.roll_number})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </CardContent>
  </Card>
</div>

{selectedStudent && (
  <div className="print-area space-y-6">
    <FeeSummaryTable
      data={feeSummaryData}
      onPay={handlePayClick}
      onCollectOther={handleCollectOtherClick}
      isReadOnly={true}
    />
  </div>
)}
      </div>
      {selectedStudent && paymentDialogInitialState && (
  <PaymentDialog
    open={isPayDialogOpen}
    onOpenChange={setIsPayDialogOpen}
    studentRecords={[]}   // public page does not have full student records
    payments={studentPayments}
    cashierProfile={null}
    onSuccess={handlePaymentSuccess}
    logActivity={async () => {}}
    initialState={paymentDialogInitialState}
  />
)}

    </div>
  );
}