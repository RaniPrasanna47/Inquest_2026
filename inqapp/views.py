from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.core.paginator import Paginator
from django.db.models import Sum
from django.shortcuts import render,redirect
from django.utils import timezone
from .forms import SignUpForm,EmailLoginForm
from .models import EventConfig,Question,Solve,AnswerAttempt
def state():
 e=EventConfig.current(); n=timezone.now()
 return e,e.is_enabled and n>=e.start_at and (e.end_at is None or n<=e.end_at)
def home(request):
 e,live=state()
 if live: return render(request,"welcome.html",{"phase":"live","started":True})
 return render(request,"timer.html",{"phase":"upcoming","started":False,"starttime":e.start_at.isoformat(),"starttime_display":timezone.localtime(e.start_at).strftime("%Y/%m/%d %H:%M:%S"),"timeleft":max(0,int((e.start_at-timezone.now()).total_seconds()))})
def signup(request):
 f=SignUpForm(request.POST or None)
 if request.method=="POST" and f.is_valid():
  u=f.save(); login(request,u); return redirect("profile")
 return render(request,"signup.html",{"form":f})
def signin(request):
    if request.user.is_authenticated:
        return redirect("profile")

    f = EmailLoginForm(
        request=request,
        data=request.POST or None
    )

    if request.method == "POST" and f.is_valid():
        login(request, f.get_user())
        return redirect("profile")

    return render(
        request,
        "registration/login.html",
        {"form": f}
    )
@login_required
def profile(request):
    score = request.user.solves.aggregate(
        total=Sum("question__points")
    )["total"] or 0

    return render(request, "profile.html", {"score": score})
@login_required
def question(request):
 e,live=state()
 if not live: messages.warning(request,"The hunt is not currently open."); return redirect("home")
 qs=list(Question.objects.filter(is_active=True).order_by("order"))
 solved=set(Solve.objects.filter(user=request.user).values_list("question_id",flat=True))
 q=next((x for x in qs if x.id not in solved),None)
 if request.method=="POST" and q:
  clean=lambda s:"".join(s.casefold().split())
  ok=clean(request.POST.get("answer",""))==clean(q.answer)
  AnswerAttempt.objects.create(user=request.user,question=q,is_correct=ok)
  if ok:
    solve, created = Solve.objects.get_or_create(
        user=request.user,
        question=q
    )

    print(
        "SOLVE DEBUG:",
        request.user.email,
        "QUESTION:",
        q.id,
        "CREATED:",
        created,
        "TOTAL SOLVES:",
        Solve.objects.filter(user=request.user).count()
    )

    messages.success(request, "Correct answer!")
  else:
    messages.error(request, "Wrong answer! Try again.")
  return redirect("inquest")
 return render(request,"question.html",{"question":q,"completed":q is None,"level":len(solved)+1,"n":len(solved),"total":len(qs),"flash":""})
def leaderboard(request):
    rows = []

    for u in User.objects.filter(is_active=True):
        profile = getattr(u, "profile", None)

        # Skip users without a player profile
        if profile is None:
            continue

        score = u.solves.aggregate(
            s=Sum("question__points")
        )["s"] or 0
        print("LEADERBOARD:", u.username, "SCORE:", score)
        last = u.solves.order_by(
            "-solved_at"
        ).values_list(
            "solved_at", flat=True
        ).first()

        rows.append({
            "pk": u.pk,
            "name": profile.name,
            "college": profile.college,
            "score": score,
            "last": last
        })

    rows.sort(
        key=lambda x: (
            -x["score"],
            x["last"] or timezone.now()
        )
    )

    page = Paginator(rows, 20).get_page(
        request.GET.get("page")
    )

    return render(
        request,
        "leaderboard.html",
        {
            "participants": page,
            "lists": (page.number - 1) * 20
        }
    )
def contact(request): return render(request,"contact.html")
